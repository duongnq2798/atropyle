// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { defineMessages } from '../../src/i18n/core';
import { ByLang, Say } from '../../src/i18n/say';
import { formatCount } from '../../src/lib/count';

const m = defineMessages({ n: '{n} cases' }, { n: '{n} trường hợp' }, { n: '{n} 种情况' });

describe('Say: a message of a server component in every language', () => {
  it('writes English, Chinese, then Vietnamese, each in a span with its lang, each with numbers of its own language', () => {
    expect(renderToStaticMarkup(<Say m={m} k="n" params={(lang) => ({ n: formatCount(67_108_864, lang) })} />)).toBe(
      '<span lang="en" class="say-en">67,108,864 cases</span>' +
        '<span lang="zh-CN" class="say-zh">67,108,864 种情况</span>' +
        '<span lang="vi" class="say-vi">67.108.864 trường hợp</span>',
    );
  });

  it('writes any text the same way with ByLang', () => {
    expect(renderToStaticMarkup(<ByLang text={(lang) => lang.toUpperCase()} />)).toBe(
      '<span lang="en" class="say-en">EN</span><span lang="zh-CN" class="say-zh">ZH</span><span lang="vi" class="say-vi">VI</span>',
    );
  });

  it('writes words that read the same in every language once, with no span (a name, "Agent")', () => {
    expect(renderToStaticMarkup(<ByLang text={() => 'Agent'} />)).toBe('Agent');
  });
});
