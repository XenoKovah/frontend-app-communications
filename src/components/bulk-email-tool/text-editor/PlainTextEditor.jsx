import React from 'react';
import PropTypes from 'prop-types';
import { Form } from '@openedx/paragon';

import './plainTextEditor.scss';

/**
 * The plain text counterpart to TextEditor: a bare box with no toolbar, no menu bar and no markup of its own.
 *
 * It carries no id or label of its own so that it inherits them from the surrounding "Body" Form.Group, exactly
 * where the rich text editor sits.
 */
export default function PlainTextEditor(props) {
  const { onChange, value, disabled } = props;

  return (
    <Form.Control
      as="textarea"
      className="plain-text-editor"
      data-testid="plainTextEditor"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
    />
  );
}

PlainTextEditor.defaultProps = {
  onChange: () => {},
  disabled: false,
  value: '',
};

PlainTextEditor.propTypes = {
  onChange: PropTypes.func,
  disabled: PropTypes.bool,
  value: PropTypes.string,
};
