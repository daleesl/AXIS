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

  it('supports standalone Kanban task add/move and standalone Lock-In timer intention', async () => {
    const user = userEvent.setup();
    render(<App />);

    const intentionInput = screen.getByLabelText('Current intention');
    expect(intentionInput).toHaveAttribute('placeholder', 'What are you locking in on?');
    await user.type(intentionInput, 'Deep work block');

    await user.click(screen.getByRole('button', { name: /board/i }));
    expect(screen.queryByLabelText('New task title')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^add$/i }));
    expect(screen.getByRole('dialog', { name: /add task/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText('New task title'), 'Draft API contract');
    await user.type(screen.getByLabelText('Optional task note'), 'Outline endpoints');
    await user.click(screen.getByRole('button', { name: /^add task$/i }));

    expect(screen.queryByRole('dialog', { name: /add task/i })).not.toBeInTheDocument();
    const todoCol = screen.getByRole('region', { name: /^TO DO$/i });
    const doingCol = screen.getByRole('region', { name: /^IN PROGRESS$/i });
    const doneCol = screen.getByRole('region', { name: /^DONE$/i });

    expect(todoCol).toHaveTextContent('Draft API contract');
    expect(todoCol).toHaveTextContent('Outline endpoints');
    expect(screen.queryByRole('button', { name: /^lock in$/i })).not.toBeInTheDocument();
    expect(screen.queryByText('0P')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /move draft api contract left/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /move draft api contract right/i }));
    expect(doingCol).toHaveTextContent('Draft API contract');
    expect(screen.getByRole('button', { name: /move draft api contract left/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /move draft api contract right/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /move draft api contract right/i }));
    expect(doneCol).toHaveTextContent('Draft API contract');
    expect(screen.queryByRole('button', { name: /move draft api contract right/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /lock-in/i }));
    expect(screen.getByLabelText('Current intention')).toHaveValue('Deep work block');
    expect(screen.queryByRole('button', { name: /toggle active task checklist/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /complete and skip to next phase/i }));
    expect(screen.getByText(/RESTING AT 5TH STATION/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /mount fuji ascent route map/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /lock-in/i }));
    expect(screen.getByLabelText('Current intention')).toHaveValue('Deep work block');
    expect(screen.queryByText('1P')).not.toBeInTheDocument();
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
    expect(screen.getByRole('alertdialog', { name: /reset climb/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^cancel$/i }));
    expect(screen.getByText(/RESTING AT 5TH STATION/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset trail/i }));
    await user.click(screen.getByRole('button', { name: /^reset$/i }));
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

  it('supports creating tasks with subtasks, inline add/remove, and auto-move without Lock-In coupling', async () => {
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
    const doneCol = screen.getByRole('region', { name: /^DONE$/i });

    expect(todoCol).toHaveTextContent('Tingi');
    expect(todoCol).toHaveTextContent('0/2');
    expect(screen.queryByRole('button', { name: /^lock in$/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: /do the receipt scanner/i }));
    expect(doingCol).toHaveTextContent('Tingi');
    expect(doingCol).toHaveTextContent('1/2');

    await user.click(screen.getByRole('button', { name: /add step to tingi/i }));
    await user.type(screen.getByLabelText('New step for Tingi'), 'Polish UI{Enter}');
    expect(doingCol).toHaveTextContent('1/3');

    await user.click(screen.getByRole('button', { name: /remove step polish ui/i }));
    expect(screen.getByRole('alertdialog', { name: /delete step/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^cancel$/i }));
    expect(doingCol).toHaveTextContent('1/3');

    await user.click(screen.getByRole('button', { name: /remove step polish ui/i }));
    await user.click(screen.getByRole('button', { name: /^delete$/i }));
    expect(doingCol).toHaveTextContent('1/2');

    await user.click(screen.getByRole('checkbox', { name: /do the debt tab/i }));
    expect(doneCol).toHaveTextContent('Tingi');
    expect(doneCol).toHaveTextContent('2/2');

    await user.click(screen.getByRole('button', { name: /lock-in/i }));
    expect(screen.queryByRole('button', { name: /toggle active task checklist/i })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Current intention')).toBeInTheDocument();
  });

  it('displays 8+ subtasks without internal height clipping and supports inline and modal editing', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /board/i }));
    await user.click(screen.getByRole('button', { name: /^add$/i }));

    await user.type(screen.getByLabelText('New task title'), 'OJT Application');
    await user.type(screen.getByLabelText('Optional task note'), 'Apply with MOA');
    const stepInput = screen.getByLabelText('Add checklist step');
    for (let i = 1; i <= 8; i += 1) {
      await user.type(stepInput, `Company ${i}{Enter}`);
    }
    await user.click(screen.getByRole('button', { name: /^add task$/i }));

    const todoCol = screen.getByRole('region', { name: /^TO DO$/i });
    expect(todoCol).toHaveTextContent('0/8');
    const cardList = screen.getByRole('checkbox', { name: /company 1/i }).closest('ul');
    expect(cardList?.className).not.toContain('max-h-44');
    expect(cardList?.className).not.toContain('overflow-y-auto');
    for (let i = 1; i <= 8; i += 1) {
      expect(screen.getByRole('checkbox', { name: new RegExp(`company ${i}`, 'i') })).toBeInTheDocument();
    }

    await user.click(screen.getByRole('checkbox', { name: /company 1/i }));
    const doingCol = screen.getByRole('region', { name: /^IN PROGRESS$/i });
    expect(doingCol).toHaveTextContent('1/8');

    // Inline step edit: Escape cancels, blank ignores, Enter saves
    await user.click(screen.getByRole('button', { name: /edit step company 2/i }));
    const inlineEdit = screen.getByLabelText('Edit step input for Company 2');
    await user.clear(inlineEdit);
    await user.type(inlineEdit, 'Cancelled{Escape}');
    expect(screen.getByText('Company 2')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit step company 2/i }));
    const blankEdit = screen.getByLabelText('Edit step input for Company 2');
    await user.clear(blankEdit);
    await user.click(screen.getByRole('button', { name: /save step/i }));
    expect(screen.getByText('Company 2')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit step company 2/i }));
    const validEdit = screen.getByLabelText('Edit step input for Company 2');
    await user.clear(validEdit);
    await user.type(validEdit, 'Elinnov Technologies{Enter}');
    expect(screen.getByText('Elinnov Technologies')).toBeInTheDocument();

    // Whole-card edit modal preserves checked state (1/9)
    await user.click(screen.getByRole('button', { name: /edit ojt application/i }));
    expect(screen.getByRole('dialog', { name: /edit task/i })).toBeInTheDocument();

    const titleField = screen.getByLabelText('Edit task title');
    await user.clear(titleField);
    await user.type(titleField, 'OJT Applications');

    const noteField = screen.getByLabelText('Edit task note');
    await user.clear(noteField);
    await user.type(noteField, 'Apply with MOA + resume');

    await user.click(screen.getByRole('button', { name: /edit draft step company 3/i }));
    const item3 = screen.getByLabelText('Checklist item 3');
    expect(item3).toHaveFocus();
    await user.clear(item3);
    await user.type(item3, 'Ally Techno Grit');

    await user.type(screen.getByLabelText('Add checklist step'), 'Company 9{Enter}');
    await user.click(screen.getByRole('button', { name: /^save changes$/i }));

    expect(doingCol).toHaveTextContent('OJT Applications');
    expect(doingCol).toHaveTextContent('Apply with MOA + resume');
    expect(doingCol).toHaveTextContent('1/9');
    expect(screen.getByRole('checkbox', { name: /company 1/i })).toBeChecked();
    expect(screen.getByText('Ally Techno Grit')).toBeInTheDocument();
    expect(screen.getByText('Company 9')).toBeInTheDocument();
  }, 15_000);

  it('guards card deletion and settings climb reset with confirmation dialogs', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /board/i }));
    await user.click(screen.getByRole('button', { name: /^add$/i }));
    await user.type(screen.getByLabelText('New task title'), 'Rainguard');
    await user.type(screen.getByLabelText('Add checklist step'), 'Alerts{Enter}');
    await user.type(screen.getByLabelText('Add checklist step'), 'Sensors{Enter}');
    await user.click(screen.getByRole('button', { name: /^add task$/i }));

    await user.click(screen.getByRole('button', { name: /delete rainguard/i }));
    const deleteDialog = screen.getByRole('alertdialog', { name: /delete task/i });
    expect(deleteDialog).toHaveTextContent(/rainguard/i);
    expect(deleteDialog).toHaveTextContent(/2 checklist steps/i);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByText('Rainguard')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete rainguard/i }));
    await user.click(screen.getByRole('button', { name: /^delete$/i }));
    expect(screen.queryByText('Rainguard')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /open settings/i }));
    expect(screen.getByRole('dialog', { name: /general settings/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /reset current climb/i }));
    expect(screen.getByRole('alertdialog', { name: /reset climb/i })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /general settings/i })).toBeInTheDocument();
  });

  it('archives DONE cards (single and bulk), expands minimized cards in ArchiveDrawer, restores, and confirms permanent deletes', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /board/i }));

    // Add Portfolio Update with note and 2 checklist steps
    await user.click(screen.getByRole('button', { name: /^add$/i }));
    await user.type(screen.getByLabelText('New task title'), 'Portfolio Update');
    await user.type(screen.getByLabelText('Optional task note'), 'Connect hosted AXIS site');
    const stepInput = screen.getByLabelText('Add checklist step');
    await user.type(stepInput, 'Deploy build{Enter}');
    await user.type(stepInput, 'Update link{Enter}');
    await user.click(screen.getByRole('button', { name: /^add task$/i }));

    // Add flat task Cleanup
    await user.click(screen.getByRole('button', { name: /^add$/i }));
    await user.type(screen.getByLabelText('New task title'), 'Cleanup');
    await user.click(screen.getByRole('button', { name: /^add task$/i }));

    // Move both tasks to DONE and check split arrows
    expect(
      screen.queryByRole('button', { name: /move portfolio update left/i }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /move portfolio update right/i }));
    expect(screen.getByRole('button', { name: /move portfolio update left/i })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /move portfolio update right/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /move portfolio update right/i }));

    await user.click(screen.getByRole('button', { name: /move cleanup right/i }));
    await user.click(screen.getByRole('button', { name: /move cleanup right/i }));

    const doneCol = screen.getByRole('region', { name: /^DONE$/i });
    expect(doneCol).toHaveTextContent('Portfolio Update');
    expect(doneCol).toHaveTextContent('Cleanup');
    expect(
      screen.queryByRole('button', { name: /move portfolio update right/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /archive portfolio update/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /archive all done tasks/i })).toBeInTheDocument();

    // Archive Portfolio Update in 1 click (reversible, no confirmation dialog)
    await user.click(screen.getByRole('button', { name: /archive portfolio update/i }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(doneCol).not.toHaveTextContent('Portfolio Update');
    expect(doneCol).toHaveTextContent('Cleanup');
    expect(screen.getByRole('button', { name: /open archive \(1\)/i })).toBeInTheDocument();

    // Bulk archive remaining DONE tasks
    await user.click(screen.getByRole('button', { name: /archive all done tasks/i }));
    expect(doneCol).not.toHaveTextContent('Cleanup');
    expect(
      screen.queryByRole('button', { name: /archive all done tasks/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /open archive \(2\)/i })).toBeInTheDocument();

    // Open Archive drawer and verify minimized cards
    await user.click(screen.getByRole('button', { name: /open archive \(2\)/i }));
    const drawer = screen.getByRole('dialog', { name: /archived tasks/i });
    expect(drawer).toHaveTextContent('Portfolio Update');
    expect(drawer).toHaveTextContent('Cleanup');

    const portfolioSummary = screen.getByRole('button', { name: /portfolio update/i });
    expect(portfolioSummary).toHaveAttribute('aria-expanded', 'false');
    expect(drawer).not.toHaveTextContent('Deploy build');

    // Expand card to view full note, steps, Restore, and Delete
    await user.click(portfolioSummary);
    expect(portfolioSummary).toHaveAttribute('aria-expanded', 'true');
    expect(drawer).toHaveTextContent('Connect hosted AXIS site');
    expect(drawer).toHaveTextContent('Deploy build');
    expect(drawer).toHaveTextContent('Update link');

    // Delete archived task opens ConfirmDialog; Escape closes only ConfirmDialog
    await user.click(screen.getByRole('button', { name: /delete archived task portfolio update/i }));
    const deleteDialog = screen.getByRole('alertdialog', { name: /delete task/i });
    expect(deleteDialog).toHaveTextContent(/portfolio update/i);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /archived tasks/i })).toBeInTheDocument();
    expect(drawer).toHaveTextContent('Portfolio Update');

    // Restore returns card to DONE and decrements archive count
    await user.click(screen.getByRole('button', { name: /restore portfolio update/i }));
    expect(doneCol).toHaveTextContent('Portfolio Update');
    expect(drawer).not.toHaveTextContent('Portfolio Update');
    expect(screen.getByRole('button', { name: /open archive \(1\)/i })).toBeInTheDocument();

    // Clear all archived tasks opens ConfirmDialog naming count
    await user.click(screen.getByRole('button', { name: /clear all archived tasks/i }));
    const clearDialog = screen.getByRole('alertdialog', { name: /clear archive/i });
    expect(clearDialog).toHaveTextContent(/1 archived task/i);
    await user.click(screen.getByRole('button', { name: /^clear all$/i }));
    expect(drawer).not.toHaveTextContent('Cleanup');
    expect(drawer).toHaveTextContent(/archived tasks appear here/i);
  });
});
