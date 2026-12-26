import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../App';

describe('AXIS app integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.setAttribute('data-theme', 'light');
  });

  it('boots in Light Mode Lock-In View and toggles cleanly to Dark Mode', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(screen.getByRole('timer', { name: '25:00' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /switch to dark theme/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    await user.click(screen.getByRole('button', { name: /ascent/i }));
    const img = document.querySelector('image');
    expect(img?.getAttribute('href')).toBe('/maps/fuji-dark.png');
  });

  it('supports Kanban task add, one-click Lock In, and increments Pomodoros on Focus finish', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /board/i }));
    await user.type(screen.getByLabelText('New task title'), 'Draft API contract');
    await user.click(screen.getByRole('button', { name: /^add$/i }));
    expect(screen.getByText('Draft API contract')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^lock in$/i }));
    expect(screen.getByRole('timer')).toBeInTheDocument();
    expect(screen.getByText('Draft API contract')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /complete and skip to next phase/i }));
    expect(screen.getByText(/RESTING AT 5TH STATION/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /mount fuji ascent route map/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /lock-in/i }));
    expect(screen.getByText('1P')).toBeInTheDocument();
  });

  it('respects Auto-Reveal on Break disabled setting', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /open settings/i }));
    await user.click(screen.getByRole('checkbox', { name: /auto-reveal fuji map on break/i }));
    await user.click(screen.getByRole('button', { name: /^done$/i }));

    await user.click(screen.getByRole('button', { name: /complete and skip to next phase/i }));
    expect(screen.queryByRole('img', { name: /mount fuji ascent route map/i })).not.toBeInTheDocument();
    expect(screen.getByRole('timer', { name: '05:00' })).toBeInTheDocument();
  });

  it('rejects non-audio uploads and invalid YouTube URLs inline without crashing', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<App />);

    await user.click(screen.getByRole('button', { name: /open audio mixer/i }));

    const fileInput = screen.getByLabelText('Upload local audio file');
    const badFile = new File(['bad'], 'readme.txt', { type: 'text/plain' });
    await user.upload(fileInput, badFile);
    expect(screen.getByText(/upload an audio file/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText('YouTube URL'), 'https://vimeo.com/123');
    await user.click(screen.getByRole('button', { name: /^load$/i }));
    expect(screen.getByText(/only youtube links are supported/i)).toBeInTheDocument();
  });

  it('shows a graceful notice when Document PiP is unavailable', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /open floating mini-window/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/chrome or edge/i);
  });
});
