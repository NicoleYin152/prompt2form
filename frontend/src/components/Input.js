import React from 'react';
import './Input.css';

const Input = ({ 
  label, 
  error, 
  required = false, 
  className = '', 
  type = 'text',
  ...props 
}) => {
  const inputClass = `input ${error ? 'input--error' : ''} ${className}`;
  
  return (
    <div className="input-group">
      {label && (
        <label className="input-label">
          {label}
          {required && <span className="input-required">*</span>}
        </label>
      )}
      <input
        type={type}
        className={inputClass}
        {...props}
      />
      {error && <span className="input-error">{error}</span>}
    </div>
  );
};

const TextArea = ({ 
  label, 
  error, 
  required = false, 
  className = '', 
  rows = 4,
  ...props 
}) => {
  const textareaClass = `input input--textarea ${error ? 'input--error' : ''} ${className}`;
  
  return (
    <div className="input-group">
      {label && (
        <label className="input-label">
          {label}
          {required && <span className="input-required">*</span>}
        </label>
      )}
      <textarea
        rows={rows}
        className={textareaClass}
        {...props}
      />
      {error && <span className="input-error">{error}</span>}
    </div>
  );
};

const Select = ({ 
  label, 
  error, 
  required = false, 
  className = '', 
  children,
  ...props 
}) => {
  const selectClass = `input input--select ${error ? 'input--error' : ''} ${className}`;
  
  return (
    <div className="input-group">
      {label && (
        <label className="input-label">
          {label}
          {required && <span className="input-required">*</span>}
        </label>
      )}
      <select
        className={selectClass}
        {...props}
      >
        {children}
      </select>
      {error && <span className="input-error">{error}</span>}
    </div>
  );
};

export { Input, TextArea, Select };
export default Input;
