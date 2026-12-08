//! Header néon NEON//WAVE avec logo, statuts et horloge.
//! Hauteur totale : 4 lignes.

use chrono::Local;
use ratatui::{
    Frame,
    layout::{Alignment, Constraint, Layout, Rect},
    style::{Color, Modifier, Style},
    text::{Line, Span},
    widgets::{Block, Paragraph},
};

use super::theme::{BACKGROUND, CYAN, GREEN, MAGENTA, MUTED, PURPLE, TEXT};

pub const BG: Color = BACKGROUND;

pub const HEADER_HEIGHT: u16 = 4;

#[derive(Clone, Copy, PartialEq)]
pub enum Repeat {
    Off,
    One,
    All,
}

impl Repeat {
    pub fn next(self) -> Self {
        match self {
            Repeat::Off => Repeat::One,
            Repeat::One => Repeat::All,
            Repeat::All => Repeat::Off,
        }
    }

    fn label(self) -> &'static str {
        match self {
            Repeat::Off => "OFF",
            Repeat::One => "ONE",
            Repeat::All => "ALL",
        }
    }
}

pub struct HeaderState {
    pub online: bool,
    pub shuffle: bool,
    pub repeat: Repeat,
    pub tick: u64,
}

impl Default for HeaderState {
    fn default() -> Self {
        Self {
            online: true,
            shuffle: false,
            repeat: Repeat::All,
            tick: 0,
        }
    }
}

fn logo_lines(tick: u64) -> Vec<Line<'static>> {
    let heights: Vec<usize> = (0..9)
        .map(|i| {
            let wave = (tick as f32 * 0.28 + i as f32 * 0.82).sin();
            (((wave + 1.0) * 2.0) as usize + 1).min(4)
        })
        .collect();

    (0..4)
        .map(|row| {
            let spans = heights
                .iter()
                .enumerate()
                .map(|(i, height)| {
                    let color = match i {
                        0..=3 => CYAN,
                        4 => PURPLE,
                        _ => MAGENTA,
                    };
                    Span::styled(
                        if row >= 4 - height { "█" } else { " " },
                        Style::default().fg(color).add_modifier(Modifier::BOLD),
                    )
                })
                .collect::<Vec<_>>();
            Line::from(spans)
        })
        .collect()
}

fn brand_lines() -> Vec<Line<'static>> {
    vec![
        Line::from(vec![
            Span::styled(
                "NEON",
                Style::default().fg(CYAN).add_modifier(Modifier::BOLD),
            ),
            Span::styled(
                "//",
                Style::default().fg(PURPLE).add_modifier(Modifier::BOLD),
            ),
            Span::styled(
                "WAVE",
                Style::default().fg(MAGENTA).add_modifier(Modifier::BOLD),
            ),
        ]),
        Line::from(""),
        Line::from(vec![
            Span::styled("TERMINAL AUDIO PLAYER", Style::default().fg(TEXT)),
            Span::styled(" • ", Style::default().fg(PURPLE)),
            Span::styled("v1.0", Style::default().fg(MUTED)),
        ]),
    ]
}

fn status_separator(area: Rect, color: Color) -> Paragraph<'static> {
    Paragraph::new(
        (0..area.height)
            .map(|_| Line::from(Span::styled("│", Style::default().fg(color))))
            .collect::<Vec<_>>(),
    )
}

fn status_line(st: &HeaderState, index: usize, compact: bool, narrow: bool) -> Line<'static> {
    let bold = Modifier::BOLD;
    match index {
        0 => Line::from(vec![
            Span::styled(
                if narrow { "" } else { "● " },
                Style::default()
                    .fg(if st.online { GREEN } else { MAGENTA })
                    .add_modifier(bold),
            ),
            Span::styled(
                if narrow {
                    if st.online { "PWR ON" } else { "PWR OFF" }
                } else if st.online {
                    if compact { "ONLINE" } else { "SYSTEM ONLINE" }
                } else if compact {
                    "OFFLINE"
                } else {
                    "SYSTEM OFFLINE"
                },
                Style::default()
                    .fg(if st.online { GREEN } else { MAGENTA })
                    .add_modifier(bold),
            ),
        ]),
        1 => Line::from(vec![
            Span::styled(
                if narrow { "" } else { "⇄ " },
                Style::default().fg(CYAN).add_modifier(bold),
            ),
            Span::styled(
                if narrow || compact {
                    if st.shuffle { "SHUF ON" } else { "SHUF OFF" }
                } else if st.shuffle {
                    "SHUFFLE: ON"
                } else {
                    "SHUFFLE: OFF"
                },
                Style::default().fg(TEXT).add_modifier(bold),
            ),
        ]),
        2 => Line::from(vec![
            Span::styled(
                if narrow { "" } else { "⟳ " },
                Style::default().fg(MAGENTA).add_modifier(bold),
            ),
            Span::styled(
                if narrow || compact {
                    "RPT "
                } else {
                    "REPEAT: "
                },
                Style::default().fg(MAGENTA).add_modifier(bold),
            ),
            Span::styled(
                st.repeat.label(),
                Style::default().fg(MAGENTA).add_modifier(bold),
            ),
        ]),
        _ => Line::from(vec![
            Span::styled(
                if narrow { "" } else { "◷ " },
                Style::default().fg(CYAN).add_modifier(bold),
            ),
            Span::styled(
                Local::now().format("%H:%M").to_string(),
                Style::default().fg(CYAN).add_modifier(bold),
            ),
        ]),
    }
}

fn render_wide(f: &mut Frame, area: Rect, st: &HeaderState) {
    let columns = Layout::horizontal([
        Constraint::Length(1),
        Constraint::Length(9),
        Constraint::Length(2),
        Constraint::Length(28),
        Constraint::Fill(1),
        Constraint::Length(20),
        Constraint::Length(1),
        Constraint::Length(17),
        Constraint::Length(1),
        Constraint::Length(16),
        Constraint::Length(1),
        Constraint::Length(12),
        Constraint::Length(1),
    ])
    .split(area);

    f.render_widget(Paragraph::new(logo_lines(st.tick)), columns[1]);
    f.render_widget(Paragraph::new(brand_lines()), columns[3]);

    for (column, index, color) in [(5, 0, GREEN), (7, 1, CYAN), (9, 2, MAGENTA), (11, 3, CYAN)] {
        let status_area = Rect {
            y: area.y + 1,
            height: 1,
            ..columns[column]
        };
        f.render_widget(
            Paragraph::new(status_line(st, index, false, false)).alignment(Alignment::Center),
            status_area,
        );
        if column < 11 {
            f.render_widget(status_separator(area, color), columns[column + 1]);
        }
    }
}

fn render_compact(f: &mut Frame, area: Rect, st: &HeaderState) {
    let rows = Layout::vertical([
        Constraint::Length(1),
        Constraint::Length(1),
        Constraint::Length(1),
    ])
    .split(area);
    let has_logo = area.width >= 18;
    let brand = if has_logo {
        Layout::horizontal([
            Constraint::Length(5),
            Constraint::Length(1),
            Constraint::Fill(1),
        ])
        .split(rows[0])
    } else {
        Layout::horizontal([Constraint::Fill(1)]).split(rows[0])
    };

    if has_logo {
        f.render_widget(
            Paragraph::new(Line::from(vec![
                Span::styled("▂▅", Style::default().fg(CYAN)),
                Span::styled("▇", Style::default().fg(PURPLE)),
                Span::styled("▅▃", Style::default().fg(MAGENTA)),
            ])),
            brand[0],
        );
    }
    let title = Line::from(vec![
        Span::styled(
            "NEON",
            Style::default().fg(CYAN).add_modifier(Modifier::BOLD),
        ),
        Span::styled(
            "//",
            Style::default().fg(PURPLE).add_modifier(Modifier::BOLD),
        ),
        Span::styled(
            "WAVE",
            Style::default().fg(MAGENTA).add_modifier(Modifier::BOLD),
        ),
    ]);
    f.render_widget(
        Paragraph::new(title),
        if has_logo { brand[2] } else { brand[0] },
    );

    if area.width >= 56 {
        f.render_widget(
            Paragraph::new(Line::from(vec![
                Span::styled("TERMINAL AUDIO PLAYER", Style::default().fg(TEXT)),
                Span::styled(" • v1.0", Style::default().fg(MUTED)),
            ]))
            .alignment(Alignment::Center),
            rows[1],
        );
        let statuses = Layout::horizontal([Constraint::Fill(1); 4]).split(rows[2]);
        for (index, column) in statuses.iter().enumerate() {
            f.render_widget(
                Paragraph::new(status_line(st, index, true, false)).alignment(Alignment::Center),
                *column,
            );
        }
    } else {
        for (row_index, indices) in [[0, 1], [2, 3]].iter().enumerate() {
            let statuses = Layout::horizontal([Constraint::Fill(1); 2]).split(rows[row_index + 1]);
            for (index, column) in indices.iter().zip(statuses.iter()) {
                f.render_widget(
                    Paragraph::new(status_line(st, *index, true, true))
                        .alignment(Alignment::Center),
                    *column,
                );
            }
        }
    }
}

pub fn render(f: &mut Frame, area: Rect, st: &HeaderState) {
    let area = Rect {
        height: HEADER_HEIGHT.min(area.height),
        ..area
    };
    f.render_widget(Block::default().style(Style::default().bg(BG)), area);
    if area.height == 0 {
        return;
    }

    let content = Rect {
        height: area.height.saturating_sub(1),
        ..area
    };
    if area.width >= 109 && content.height >= 3 {
        render_wide(f, content, st);
    } else {
        render_compact(f, content, st);
    }

    let rule = Rect {
        y: area.y + area.height.saturating_sub(1),
        height: 1,
        ..area
    };
    f.render_widget(
        Paragraph::new(Span::styled(
            "━".repeat(area.width as usize),
            Style::default().fg(MAGENTA),
        )),
        rule,
    );
}

#[cfg(test)]
mod tests {
    use super::*;
    use ratatui::{Terminal, backend::TestBackend};

    #[test]
    fn renders_on_narrow_and_wide_terminals() {
        for width in [20, 40, 55, 56, 108, 109, 120] {
            let backend = TestBackend::new(width, HEADER_HEIGHT);
            let mut terminal = Terminal::new(backend).unwrap();
            terminal
                .draw(|frame| render(frame, frame.area(), &HeaderState::default()))
                .unwrap();
        }
    }
}
