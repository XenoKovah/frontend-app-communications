/**
 * @jest-environment jsdom
 */
import {
  htmlToPlainText, isPlainTextBody, plainTextToHtml, stripHtmlToPlainText,
} from '../plainTextBody';

describe('plainTextToHtml', () => {
  test('escapes markup so it is sent as text rather than interpreted', () => {
    expect(plainTextToHtml('a < b & c > d')).toEqual('a &lt; b &amp; c &gt; d');
  });
  test('turns every newline into a line break', () => {
    expect(plainTextToHtml('one\ntwo\n\nthree')).toEqual('one<br />\ntwo<br />\n<br />\nthree');
  });
  test('normalises windows line endings', () => {
    expect(plainTextToHtml('one\r\ntwo')).toEqual('one<br />\ntwo');
  });
  test('leaves an empty body empty, so that validation still rejects it', () => {
    expect(plainTextToHtml('')).toEqual('');
  });
});

describe('htmlToPlainText', () => {
  test('is the exact inverse of plainTextToHtml', () => {
    const text = 'Hi <everyone>,\n\nRead https://x.test/a?b=1&c=2 — it is &amp; and 100% done.\nThanks';
    expect(htmlToPlainText(plainTextToHtml(text))).toEqual(text);
  });
  test('accepts line breaks written without a trailing newline', () => {
    expect(htmlToPlainText('one<br>two<br/>three')).toEqual('one\ntwo\nthree');
  });
});

describe('stripHtmlToPlainText', () => {
  test('keeps the words and drops the markup', () => {
    expect(stripHtmlToPlainText('<p>Hello <strong>there</strong></p>')).toEqual('Hello there');
  });
  test('breaks lines on block elements instead of running them together', () => {
    expect(stripHtmlToPlainText('<p>one</p><p>two</p>')).toEqual('one\ntwo');
    expect(stripHtmlToPlainText('<ul><li>one</li><li>two</li></ul>')).toEqual('one\ntwo');
  });
  test('unescapes entities rather than showing them verbatim', () => {
    expect(stripHtmlToPlainText('<p>a &amp; b &lt; c</p>')).toEqual('a & b < c');
  });
  test('keeps the blank line between paragraphs that a rich text editor writes', () => {
    expect(stripHtmlToPlainText('<p>one</p>\n<p>two</p>')).toEqual('one\n\ntwo');
  });
  test('caps the run of blank lines that deeply indented markup would otherwise leave behind', () => {
    expect(stripHtmlToPlainText('<div>\n  <p>one</p>\n\n\n  <p>two</p>\n</div>')).toEqual('one\n\ntwo');
  });
  test('handles an empty body', () => {
    expect(stripHtmlToPlainText('')).toEqual('');
  });
});

describe('isPlainTextBody', () => {
  test('recognises a body the plain text box could have produced', () => {
    expect(isPlainTextBody(plainTextToHtml('one\ntwo <three>'))).toBe(true);
    expect(isPlainTextBody('one<br>two')).toBe(true);
    expect(isPlainTextBody('')).toBe(true);
  });
  test('rejects a body carrying markup', () => {
    expect(isPlainTextBody('<p>one</p>')).toBe(false);
    expect(isPlainTextBody('one <em>two</em>')).toBe(false);
    expect(isPlainTextBody('<brave>one</brave>')).toBe(false);
  });
  test('rejects entities the plain text box never emits', () => {
    expect(isPlainTextBody('one&nbsp;two')).toBe(false);
  });
});
