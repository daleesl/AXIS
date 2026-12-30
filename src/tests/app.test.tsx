import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../App';

describe('AXIS app integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.setAttribute('data-theme', 'light');
    document.documentElement.setAttribute('data-map-style', 'color');
  });

  it('boots in Light Mode Lock-In View and switches to Dark Mode via General Settings', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(screen.getByRole('timer', { name: '25:00' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /switch to dark theme/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /open settings/i }));
    expect(screen.getByRole('dialog', { name: /general settings/i })).toBeInTheDocument();
    expect(document.getElementById('focus-minutes')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^dark$/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    await user.click(screen.getByRole('button', { name: /^done$/i }));

    await user.click(screen.getByRole('button', { name: /ascent/i }));
    const img = document.querySelector('image');
    expect(img?.getAttribute('href')).toBe('/maps/fuji-color-dark.webp');

    await user.click(screen.getByRole('button', { name: /open settings/i }));
    await user.click(screen.getByRole('button', { name: /monochrome/i }));
    expect(document.documentElement.getAttribute('data-map-style')).toBe('monochrome');
    await user.click(screen.getByRole('button', { name: /^done$/i }));
    expect(img?.getAttribute('href')).toBe('/maps/fuji-dark.png');
  });

  it('edits timer durations directly from the Lock-In tab', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /edit timer durations/i }));
    expect(screen.getByRole('dialog', { name: /timer settings/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^45$/i }));
    await user.click(screen.getByRole('button', { name: /^done$/i }));

    expect(screen.queryByRole('dialog', { name: /timer settings/i })).not.toBeInTheDocument();
    expect(screen.getByRole('timer', { name: '45:00' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /LOCKED IN · 45M/i })).toBeInTheDocument();
  });

  it('supports Kanban task add, one-click Lock In, and increments Pomodoros on Focus finish', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /board/i }));
    expect(screen.queryByLabelText('New task title')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^add$/i }));
    expect(screen.getByRole('dialog', { name: /add task/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText('New task title'), 'Draft API contract');
    await user.type(screen.getByLabelText('Optional task note'), 'Outline endpoints');
    await user.click(screen.getByRole('button', { name: /^add task$/i }));

    expect(screen.queryByRole('dialog', { name: /add task/i })).not.toBeInTheDocument();
    expect(screen.getByText('Draft API contract')).toBeInTheDocument();
    expect(screen.getByText('Outline endpoints')).toBeInTheDocument();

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

  it('resets the trail and timer back to Kawaguchiko from the Ascent HUD', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /complete and skip to next phase/i }));
    expect(screen.getByText(/RESTING AT 5TH STATION/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset trail/i }));
    expect(screen.getByText(/READY AT KAWAGUCHIKO/i)).toBeInTheDocument();
    expect(screen.getByText(/LOCKED IN · 0\/4/i)).toBeInTheDocument();
    expect(screen.getByText('25:00')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/trail reset to kawaguchiko/i);
  });

  it('collapses the navbar in fullscreen across all views and slides down on top hover', async () => {
    const user = userEvent.setup();
    const originalDescriptor = Object.getOwnPropertyDescriptor(document, 'fullscreenElement');
    let fullscreenEl: Element | null = null;
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fullscreenEl,
    });

    try {
      render(<App />);
      const header = document.querySelector('header');
      expect(header).toHaveAttribute('data-collapsed', 'false');

      fullscreenEl = document.documentElement;
      act(() => {
        document.dispatchEvent(new Event('fullscreenchange'));
      });

      expect(header).toHaveAttribute('data-collapsed', 'true');
      expect(header?.className).toContain('-translate-y-full');
      expect(document.querySelector('main')?.className).toContain('min-h-screen');

      act(() => {
        fireEvent.mouseMove(window, { clientY: 6 });
      });
      expect(header).toHaveAttribute('data-collapsed', 'false');
      expect(header?.className).toContain('translate-y-0');

      await user.click(screen.getByRole('button', { name: /ascent/i }));
      expect(document.querySelector('main')?.className).toContain('h-screen');
      const hud = screen.getByLabelText('Ascent telemetry HUD');
      const zoomControls = screen.getByRole('button', { name: /zoom in map/i }).parentElement;
      expect(hud.className).toContain('sm:translate-y-[61px]');
      expect(zoomControls?.className).toContain('sm:translate-y-[61px]');

      fireEvent.mouseLeave(header!);
      await act(async () => {
        await new Promise((r) => setTimeout(r, 140));
      });
      expect(header).toHaveAttribute('data-collapsed', 'true');
      expect(hud.className).toContain('translate-y-0');
      expect(zoomControls?.className).toContain('translate-y-0');

      fireEvent.mouseEnter(screen.getByTestId('fullscreen-nav-trigger'));
      expect(header).toHaveAttribute('data-collapsed', 'false');
      expect(hud.className).toContain('sm:translate-y-[61px]');

      await user.click(screen.getByRole('button', { name: /board/i }));
      expect(document.querySelector('main')?.className).toContain('min-h-screen');
      expect(document.querySelector('main')?.className).toContain('sm:translate-y-[61px]');

      fullscreenEl = null;
      act(() => {
        document.dispatchEvent(new Event('fullscreenchange'));
      });
      expect(header).toHaveAttribute('data-collapsed', 'false');
      expect(header?.className).not.toContain('-translate-y-full');
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(document, 'fullscreenElement', originalDescriptor);
      } else {
        delete (document as { fullscreenElement?: Element | null }).fullscreenElement;
      }
    }
  });

  it('reframes the Ascent map viewBox and fills remaining viewport height when not fullscreen', async () => {
    const user = userEvent.setup();
    const originalDescriptor = Object.getOwnPropertyDescriptor(document, 'fullscreenElement');
    let fullscreenEl: Element | null = null;
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fullscreenEl,
    });

    try {
      render(<App />);
      const lockInMain = document.querySelector('main');
      expect(lockInMain?.className).toContain('flex-1');
      expect(lockInMain?.className).not.toContain('100vh-61px');

      await user.click(screen.getByRole('button', { name: /ascent/i }));

      const mapSvg = screen.getByRole('img', { name: /mount fuji ascent route map/i });
      const main = document.querySelector('main');
      expect(mapSvg.getAttribute('viewBox')).toBe('0 78 1344 678');
      expect(mapSvg.getAttribute('preserveAspectRatio')).toBe('xMidYMid slice');
      expect(document.querySelectorAll('main svg filter')).toHaveLength(0);
      expect(main?.className).toContain('flex-1');
      expect(main?.className).toContain('min-h-0');

      fullscreenEl = document.documentElement;
      act(() => {
        document.dispatchEvent(new Event('fullscreenchange'));
      });
      expect(mapSvg.getAttribute('viewBox')).toBe('0 0 1344 756');
      expect(main?.className).toContain('h-screen');

      fullscreenEl = null;
      act(() => {
        document.dispatchEvent(new Event('fullscreenchange'));
      });
      expect(mapSvg.getAttribute('viewBox')).toBe('0 78 1344 678');

      await user.click(screen.getByRole('button', { name: /board/i }));
      const boardMain = document.querySelector('main');
      expect(boardMain?.className).toContain('flex-1');
      expect(boardMain?.className).not.toContain('100vh-61px');
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(document, 'fullscreenElement', originalDescriptor);
      } else {
        delete (document as { fullscreenElement?: Element | null }).fullscreenElement;
      }
    }
  });

  it('controls central master and music volume from the TopBar popover, Audio Drawer, and M shortcut', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /volume controls/i }));
    const masterSlider = screen.getByLabelText('Master volume') as HTMLInputElement;
    const musicSlider = screen.getByLabelText('Music and stream volume') as HTMLInputElement;
    expect(masterSlider.value).toBe('0.8');
    expect(musicSlider.value).toBe('0.7');

    fireEvent.change(masterSlider, { target: { value: '0.4' } });
    fireEvent.change(musicSlider, { target: { value: '0.5' } });
    expect(masterSlider.value).toBe('0.4');
    expect(musicSlider.value).toBe('0.5');

    await user.click(screen.getByRole('button', { name: /mute all audio/i }));
    expect(screen.getByRole('button', { name: /unmute audio/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'm' });
    expect(screen.getByRole('button', { name: /mute all audio/i })).toBeInTheDocument();

    // Closing popover and checking mirrored values inside Audio Drawer
    fireEvent.keyDown(window, { key: 'Escape' });
    await user.click(screen.getByRole('button', { name: /open audio mixer/i }));
    const drawerMaster = screen.getByLabelText('Drawer master volume') as HTMLInputElement;
    const drawerMusic = screen.getByLabelText('Drawer music and stream volume') as HTMLInputElement;
    expect(drawerMaster.value).toBe('0.4');
    expect(drawerMusic.value).toBe('0.5');
  });

  it('shows a graceful notice when Document PiP is unavailable', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /open floating mini-window/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/chrome or edge/i);
  });

  it('supports creating tasks with subtasks, inline add/remove, auto-move, and Lock-In checklist sync', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /board/i }));
    await user.click(screen.getByRole('button', { name: /^add$/i }));

    await user.type(screen.getByLabelText('New task title'), 'Tingi');
    const stepInput = screen.getByLabelText('Add checklist step');
    await user.type(stepInput, 'Do the receipt scanner{Enter}');
    await user.type(stepInput, 'Temp step');
    await user.click(screen.getByRole('button', { name: /add checklist step button/i }));
    await user.click(screen.getByRole('button', { name: /remove draft step temp step/i }));
    await user.type(stepInput, 'Do the debt tab');
    await user.click(screen.getByRole('button', { name: /^add task$/i }));

    const todoCol = screen.getByRole('region', { name: /^TO DO$/i });
    const doingCol = screen.getByRole('region', { name: /^IN PROGRESS$/i });

    expect(todoCol).toHaveTextContent('Tingi');
    expect(todoCol).toHaveTextContent('0/2');

    await user.click(screen.getByRole('checkbox', { name: /do the receipt scanner/i }));
    expect(doingCol).toHaveTextContent('Tingi');
    expect(doingCol).toHaveTextContent('1/2');

    await user.click(screen.getByRole('button', { name: /add step to tingi/i }));
    await user.type(screen.getByLabelText('New step for Tingi'), 'Polish UI{Enter}');
    expect(doingCol).toHaveTextContent('1/3');

    await user.click(screen.getByRole('button', { name: /remove step polish ui/i }));
    expect(doingCol).toHaveTextContent('1/2');

    await user.click(screen.getByRole('button', { name: /^lock in$/i }));
    const checklistToggle = screen.getByRole('button', { name: /toggle active task checklist/i });
    expect(checklistToggle).toHaveTextContent('1/2');

    await user.click(checklistToggle);
    await user.click(screen.getByRole('checkbox', { name: /do the debt tab/i }));
    expect(screen.queryByRole('button', { name: /toggle active task checklist/i })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Current intention')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /board/i }));
    const doneCol = screen.getByRole('region', { name: /^DONE$/i });
    expect(doneCol).toHaveTextContent('Tingi');
    expect(doneCol).toHaveTextContent('2/2');
  });
});
