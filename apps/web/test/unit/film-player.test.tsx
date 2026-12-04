import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { FilmPlayer } from '../../src/home/film-player';

const props = {
  className: 'frame',
  src: '/film/a.mp4',
  captions: '/film/a.en.vtt',
  poster: '/poster.webp',
  length: '2:45',
  label: 'Play the film',
};

describe('the film player of the home page', () => {
  it("keeps the browser's controls in the HTML, so the film plays without JavaScript, and loads nothing", () => {
    const html = renderToString(<FilmPlayer {...props} />);
    expect(html).toMatch(/<video[^>]*controls=""/);
    expect(html).toContain('preload="none"');
    expect(html).not.toContain('autoplay');
    expect(html).not.toContain('home-film-play');
    expect(html).toContain('<track kind="captions" src="/film/a.en.vtt" srcLang="en" label="English" default=""/>');
  });

  it('shows its own play button once the page runs, then plays with the controls and moves the focus to the player', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    render(<FilmPlayer {...props} />);
    const button = await screen.findByRole('button', { name: 'Play the film · 2:45' });
    const video = screen.getByTestId('home-film-video') as HTMLVideoElement;
    expect(video.controls).toBe(false);
    fireEvent.click(button);
    expect(play).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByTestId('home-film-play')).toBeNull());
    expect(video.controls).toBe(true);
    expect(document.activeElement).toBe(video);
    play.mockRestore();
  });
});
