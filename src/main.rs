mod ui;

use std::{io, time::Duration};

use crossterm::{
    event::{self, Event, KeyCode, KeyEventKind},
    execute,
    terminal::{EnterAlternateScreen, LeaveAlternateScreen, disable_raw_mode, enable_raw_mode},
};
use ratatui::{
    Terminal,
    backend::CrosstermBackend,
    layout::{Constraint, Layout},
    style::Style,
    widgets::Block,
};

use ui::header::{BG, HEADER_HEIGHT, HeaderState};

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    let mut stdout = io::stdout();
    execute!(stdout, EnterAlternateScreen)?;
    let mut terminal = Terminal::new(CrosstermBackend::new(stdout))?;

    let mut state = HeaderState::default();
    let res = run(&mut terminal, &mut state);

    disable_raw_mode()?;
    execute!(terminal.backend_mut(), LeaveAlternateScreen)?;
    terminal.show_cursor()?;
    res
}

fn run(
    terminal: &mut Terminal<CrosstermBackend<io::Stdout>>,
    st: &mut HeaderState,
) -> io::Result<()> {
    loop {
        terminal.draw(|f| {
            f.render_widget(Block::default().style(Style::default().bg(BG)), f.area());
            let [head, _rest] =
                Layout::vertical([Constraint::Length(HEADER_HEIGHT), Constraint::Fill(1)])
                    .areas(f.area());
            ui::header::render(f, head, st);
        })?;

        if event::poll(Duration::from_millis(100))? {
            if let Event::Key(k) = event::read()? {
                if k.kind == KeyEventKind::Press {
                    match k.code {
                        KeyCode::Char('q') | KeyCode::Esc => return Ok(()),
                        KeyCode::Char('s') => st.shuffle = !st.shuffle,
                        KeyCode::Char('r') => st.repeat = st.repeat.next(),
                        _ => {}
                    }
                }
            }
        }
        st.tick += 1;
    }
}
