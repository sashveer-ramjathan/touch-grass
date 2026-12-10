//! The terminal itself: raw mode, the mouse, and the frame loop.

use std::io::{self, Write};
use std::sync::mpsc::Receiver;
use std::time::{Duration, Instant};

use crossterm::event::{
    self, DisableMouseCapture, EnableMouseCapture, Event, KeyCode, KeyEvent, KeyEventKind, KeyModifiers,
    MouseEventKind,
};
use crossterm::terminal::{self, EnterAlternateScreen, LeaveAlternateScreen};
use crossterm::{cursor, execute};

use crate::app::{App, Key, Mouse};
use crate::weather::Sky;

/// Puts the terminal back the way it was, however the program leaves.
struct Screen;

impl Screen {
    fn enter() -> io::Result<Screen> {
        terminal::enable_raw_mode()?;
        let screen = Screen;
        execute!(
            io::stdout(),
            EnterAlternateScreen,
            EnableMouseCapture,
            cursor::Hide
        )?;
        Ok(screen)
    }
}

impl Drop for Screen {
    fn drop(&mut self) {
        restore();
    }
}

fn restore() {
    let _ = execute!(
        io::stdout(),
        cursor::Show,
        DisableMouseCapture,
        LeaveAlternateScreen
    );
    let _ = terminal::disable_raw_mode();
}

fn size() -> (usize, usize) {
    match terminal::size() {
        Ok((cols, rows)) if cols > 0 && rows > 0 => (usize::from(cols), usize::from(rows)),
        _ => (80, 24),
    }
}

fn key(event: KeyEvent) -> Option<Key> {
    if event.kind == KeyEventKind::Release {
        return None;
    }
    if event.modifiers.contains(KeyModifiers::CONTROL) {
        // Raw mode turns Ctrl+C into an ordinary key, so honour it here.
        return matches!(event.code, KeyCode::Char('c' | 'd')).then_some(Key::Esc);
    }
    match event.code {
        KeyCode::Char(ch) => Some(Key::Char(ch)),
        KeyCode::Left => Some(Key::Left),
        KeyCode::Right => Some(Key::Right),
        KeyCode::Up => Some(Key::Up),
        KeyCode::Down => Some(Key::Down),
        KeyCode::Esc => Some(Key::Esc),
        _ => None,
    }
}

/// How often the meadow is saved while it runs, so that a closed window loses little.
const HOUSEKEEPING: Duration = Duration::from_secs(30);

/// Runs the meadow until the player leaves. `fps` is the frame rate to aim for. `housekeeping`
/// is called every half minute, to save. `skies` brings reports of the real weather, if the player
/// asked for it.
pub fn run(
    app: &mut App,
    fps: u32,
    housekeeping: &mut dyn FnMut(&mut App),
    skies: Option<&Receiver<Result<Sky, String>>>,
) -> io::Result<()> {
    // The release build aborts on panic, which skips destructors, so restore the terminal first.
    let default_hook = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        restore();
        default_hook(info);
    }));

    let _screen = Screen::enter()?;
    let mut out = io::stdout().lock();
    let frame = Duration::from_secs_f64(1.0 / f64::from(fps.clamp(5, 240)));
    let mut last = Instant::now();
    let mut kept = last;
    app.resize(size());
    loop {
        let deadline = last + frame;
        loop {
            let wait = deadline.saturating_duration_since(Instant::now());
            if !event::poll(wait)? {
                break;
            }
            match event::read()? {
                Event::Key(event) => {
                    if key(event).is_some_and(|key| app.key(key)) {
                        return Ok(());
                    }
                }
                Event::Mouse(mouse) => {
                    let kind = match mouse.kind {
                        MouseEventKind::Down(_) => Some(Mouse::Press),
                        MouseEventKind::Up(_) => Some(Mouse::Release),
                        MouseEventKind::Moved | MouseEventKind::Drag(_) => Some(Mouse::Move),
                        _ => None,
                    };
                    if let Some(kind) = kind {
                        app.mouse(mouse.column, mouse.row, kind);
                    }
                }
                Event::Resize(..) => app.resize(size()),
                _ => {}
            }
        }
        while let Some(report) = skies.and_then(|skies| skies.try_recv().ok()) {
            app.sky(report);
        }
        let now = Instant::now();
        app.tick(now.duration_since(last).as_secs_f32());
        last = now;
        if now.duration_since(kept) >= HOUSEKEEPING {
            kept = now;
            housekeeping(app);
        }
        out.write_all(app.frame().as_bytes())?;
        out.flush()?;
    }
}
