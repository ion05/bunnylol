/**
 * The Claude and ChatGPT buttons on X are only as good as the prompt they open:
 * the right post link, and the post's own words, since neither can usually open
 * x.com.
 */

import { describe, expect, it } from 'vitest';
import {
  ASK_ACTIONS,
  buildAskPrompt,
  chatgptHandoff,
  chatgptUrl,
  claudeUrl,
  isMainPost,
  postUrlFromHref,
} from '../src/lib/x-post';

describe('postUrlFromHref', () => {
  it('normalises every permalink shape X uses to one x.com status link', () => {
    expect(postUrlFromHref('/jack/status/20')).toBe('https://x.com/jack/status/20');
    expect(postUrlFromHref('/jack/status/20/photo/1')).toBe('https://x.com/jack/status/20');
    expect(postUrlFromHref('https://twitter.com/jack/status/20?s=46')).toBe(
      'https://x.com/jack/status/20',
    );
    expect(postUrlFromHref('https://mobile.x.com/jack/status/20')).toBe(
      'https://x.com/jack/status/20',
    );
  });

  it('refuses anything that is not a post on X', () => {
    expect(postUrlFromHref('/jack')).toBeNull();
    expect(postUrlFromHref('/i/status')).toBeNull();
    expect(postUrlFromHref('https://evil.example/jack/status/20')).toBeNull();
    expect(postUrlFromHref('http://[bad')).toBeNull();
  });
});

describe('buildAskPrompt', () => {
  const post = {
    url: 'https://x.com/jack/status/20',
    handle: '@jack',
    name: 'jack',
    text: 'just setting up my twttr\nsecond line',
    quoted: null,
  };

  it('puts the ask first, then the link, author and quoted text', () => {
    const prompt = buildAskPrompt(post, 'Fact check this post.');
    expect(prompt.split('\n')[0]).toBe('Fact check this post.');
    expect(prompt).toContain('Post: https://x.com/jack/status/20');
    expect(prompt).toContain('Author: jack @jack');
    expect(prompt).toContain('> just setting up my twttr\n> second line');
  });

  it('says so when the post has no text, and includes a quoted post', () => {
    const prompt = buildAskPrompt({ ...post, text: ' ', quoted: 'the original' }, 'Why?');
    expect(prompt).toContain('> (no text, media only)');
    expect(prompt).toContain('Quoting:\n> the original');
  });

  it('cuts a very long post so the URL stays usable', () => {
    const prompt = buildAskPrompt({ ...post, text: 'a'.repeat(20000) }, 'Why?');
    expect(prompt.length).toBeLessThan(4200);
    expect(prompt).toContain('…');
  });

  it('round-trips through the claude.ai URL', () => {
    const prompt = buildAskPrompt(post, at0().ask);
    const url = new URL(claudeUrl(prompt));
    expect(url.origin + url.pathname).toBe('https://claude.ai/new');
    expect(url.searchParams.get('q')).toBe(prompt);
  });

  it('round-trips through the chatgpt.com URL and its prefill handoff', () => {
    const prompt = buildAskPrompt(post, at0().ask);
    const url = new URL(chatgptUrl(prompt));
    expect(url.origin + url.pathname).toBe('https://chatgpt.com/');
    expect(url.searchParams.get('q')).toBe(prompt);
    expect(chatgptHandoff(url.href)).toBe(prompt);
  });

  it('hands off only links BunnyLol opened, so ChatGPT keeps its own q links', () => {
    expect(chatgptHandoff('https://chatgpt.com/?q=hello')).toBeNull();
    expect(chatgptHandoff('https://chatgpt.com/#bunnylol')).toBeNull();
    expect(chatgptHandoff('https://evil.example/?q=hello#bunnylol')).toBeNull();
    expect(chatgptHandoff('not a url')).toBeNull();
  });
});

function at0() {
  const first = ASK_ACTIONS[0];
  if (!first) throw new Error('no actions');
  return first;
}

describe('isMainPost', () => {
  const post = 'https://x.com/jack/status/20';
  const reply = 'https://x.com/someone/status/21';
  const no = () => false;
  const yes = () => true;

  it('on a post page, keeps only the open post, not the replies or the thread above', () => {
    expect(isMainPost(post, 'https://x.com/jack/status/20', no)).toBe(true);
    expect(isMainPost(post, 'https://x.com/Jack/status/20/photo/1', no)).toBe(true);
    expect(isMainPost(reply, 'https://x.com/jack/status/20', no)).toBe(false);
    expect(isMainPost('https://x.com/jack/status/19', 'https://x.com/jack/status/20', no)).toBe(
      false,
    );
  });

  it('elsewhere, keeps every post X does not mark as a reply', () => {
    expect(isMainPost(post, 'https://x.com/home', no)).toBe(true);
    expect(isMainPost(reply, 'https://x.com/search?q=jack', yes)).toBe(false);
    expect(isMainPost(reply, 'https://x.com/someone/with_replies', yes)).toBe(false);
  });
});
