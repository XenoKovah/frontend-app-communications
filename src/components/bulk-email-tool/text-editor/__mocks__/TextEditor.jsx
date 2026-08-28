import React from 'react';
import PropTypes from 'prop-types';

/**
 * We represent tinyMCE here as a textarea, because tinyMCE has no support for testing
 * with jest, so we need to mock it out. This is not ideal, but since the TextEditor
 * component is really just a wrapper, we're not too concerned about unit testing.
 *
 * It reports its changes the way tinyMCE does, as the new value rather than as the DOM event, so that a test can
 * assert on the body the form ends up sending.
 */
function MockTinyMCE({ onChange, value }) {
  return <textarea data-testid="textEditor" value={value} onChange={(event) => onChange(event.target.value)} />;
}

MockTinyMCE.defaultProps = {
  value: '',
};

MockTinyMCE.propTypes = {
  onChange: PropTypes.func.isRequired,
  value: PropTypes.string,
};

export default function TextEditor({ onChange, value }) {
  return <MockTinyMCE onChange={onChange} value={value} />;
}

TextEditor.defaultProps = {
  value: '',
};

TextEditor.propTypes = {
  onChange: PropTypes.func.isRequired,
  value: PropTypes.string,
};
