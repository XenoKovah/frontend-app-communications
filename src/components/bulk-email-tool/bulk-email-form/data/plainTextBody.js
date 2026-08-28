/**
 * Conversions between the plain text a user types and the HTML the bulk email pipeline stores.
 *
 * `editor.emailBody` always holds the HTML that will be sent, whichever editor produced it. That is deliberate: the
 * LMS keeps the body in `CourseEmail.html_message`, and that is also what comes back when a scheduled email is
 * reopened for editing. Keeping one representation means the POST body, the PATCH body, form validation and the
 * scheduled email round trip do not have to know which editor was on screen.
 *
 * So plain text mode does not bypass the HTML, it constrains it: the text is escaped and its line breaks become
 * `<br>`, and nothing else. A course email is always sent as a multipart message — the LMS runs the HTML through
 * lynx for the text/plain part and attaches the HTML as the alternative — so a body encoded this way arrives with no
 * styling of its own and with the author's line breaks intact in both parts.
 */

const LINE_BREAK = '<br />';

// Any tag that is not a <br>, which is the only markup plain text mode produces. Used to recognise a body that was
// written as plain text, so that reopening it does not drop the author back into the rich text editor.
const NON_LINE_BREAK_TAG = /<\s*\/?\s*(?!br\b)[a-z!/?][^>]*>/i;

// An entity reference other than the three that plainTextToHtml emits. A rich text editor readily produces others
// (&nbsp; above all), and they would show up verbatim in a textarea, so a body containing one is not plain text.
const FOREIGN_ENTITY = /&(?!amp;|lt;|gt;)[a-z#][a-z0-9]*;/i;

// Elements that occupy their own line. Flattening markup to text has to break on these, or paragraphs and list items
// run together into a single line.
const BLOCK_ELEMENTS = [
  'address', 'article', 'aside', 'blockquote', 'dd', 'div', 'dl', 'dt', 'fieldset', 'figcaption', 'figure',
  'footer', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'li', 'main', 'nav', 'ol', 'p', 'pre',
  'section', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul',
].join(',');

/**
 * Encodes plain text as the HTML to send: escaped text, with a line break for every newline.
 * @param {string} text the raw contents of the plain text box
 * @returns {string} HTML that renders as exactly that text
 */
export const plainTextToHtml = (text) => (text || '')
  .replace(/\r\n?/g, '\n')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/\n/g, `${LINE_BREAK}\n`);

/**
 * The exact inverse of plainTextToHtml, used to fill the plain text box from the stored body.
 *
 * Unescaping `&lt;` and `&gt;` before `&amp;` is what makes it exact: text that literally reads `&amp;` is stored as
 * `&amp;amp;` and has to come back as `&amp;`, not as `&`.
 * @param {string} html a body produced by plainTextToHtml
 * @returns {string} the text it was made from
 */
export const htmlToPlainText = (html) => (html || '')
  .replace(/<br\s*\/?>\n?/gi, '\n')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&');

/**
 * Flattens arbitrary HTML to text, dropping every bit of markup.
 *
 * This is the lossy conversion, run once when the author turns plain text on with rich text already in the editor.
 * Losing the formatting is the point of the switch; losing the words would not be, so the text is kept and the
 * structure becomes line breaks.
 * @param {string} html the current rich text body
 * @returns {string} its visible text
 */
export const stripHtmlToPlainText = (html) => {
  if (!html) {
    return '';
  }
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  body.querySelectorAll('br').forEach((lineBreak) => lineBreak.replaceWith('\n'));
  // Appended inside the element, so the break lands after the element's own text rather than before it.
  body.querySelectorAll(BLOCK_ELEMENTS).forEach((element) => element.append('\n'));
  return (body.textContent || '')
    .replace(/\r\n?/g, '\n')
    // The indentation of the markup is not the indentation of the message, so drop the whitespace that sits at
    // either end of a line.
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    // Nested blocks (a <li> inside a <ul>, say) each contribute a break of their own, on top of any the source
    // markup already had. Cap the runs rather than handing back a body full of blank lines.
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

/**
 * Returns true if the body contains nothing that the plain text box could not have produced, i.e. no markup beyond
 * line breaks and no entity references beyond the escapes.
 * @param {string} html a stored email body
 */
export const isPlainTextBody = (html) => {
  const body = html || '';
  return !NON_LINE_BREAK_TAG.test(body) && !FOREIGN_ENTITY.test(body);
};
