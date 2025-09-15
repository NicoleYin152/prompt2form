import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import axios from 'axios';
import FormPage from './FormPage';
import './App.css';

const API_BASE_URL = process.env.NODE_ENV === 'production' 
  ? 'https://your-backend-url.com' 
  : 'http://localhost:8000';

function HomePage() {
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [generatedForm, setGeneratedForm] = useState(null);
  const [approving, setApproving] = useState(false);
  const [shareLink, setShareLink] = useState(null);
  const [improvingField, setImprovingField] = useState(null);
  const [translatedForm, setTranslatedForm] = useState(null);
  const [translating, setTranslating] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!description.trim()) {
      setError('Please enter a form description');
      return;
    }

    setLoading(true);
    setError(null);
    setGeneratedForm(null);

    try {
      const response = await axios.post(`${API_BASE_URL}/generate-form`, {
        description: description.trim()
      });

      setGeneratedForm(response.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to generate form. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!generatedForm?.form_id) {
      setError('No form to approve');
      return;
    }

    setApproving(true);
    setError(null);

    try {
      const response = await axios.post(`${API_BASE_URL}/approve-form/${generatedForm.form_id}`);
      setShareLink(response.data.share_link);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to approve form. Please try again.');
    } finally {
      setApproving(false);
    }
  };

  const handleImproveQuestion = async (fieldIndex) => {
    if (!generatedForm) return;

    setImprovingField(fieldIndex);
    setError(null);

    try {
      const response = await axios.post(`${API_BASE_URL}/improve-question`, {
        question_text: generatedForm.fields[fieldIndex].label
      });

      // Update the form with improved text
      const updatedForm = {
        ...generatedForm,
        fields: generatedForm.fields.map((field, index) => 
          index === fieldIndex 
            ? { ...field, label: response.data.improved_text }
            : field
        )
      };
      setGeneratedForm(updatedForm);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to improve question. Please try again.');
    } finally {
      setImprovingField(null);
    }
  };

  const handleTranslateForm = async (targetLanguage) => {
    if (!generatedForm?.form_id) return;

    setTranslating(true);
    setError(null);

    try {
      const response = await axios.post(`${API_BASE_URL}/translate-form/${generatedForm.form_id}`, {
        target_language: targetLanguage
      });
      setTranslatedForm(response.data.translated_form);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to translate form. Please try again.');
    } finally {
      setTranslating(false);
    }
  };

  const handleReset = () => {
    setDescription('');
    setError(null);
    setGeneratedForm(null);
    setShareLink(null);
    setTranslatedForm(null);
  };

  return (
    <div className="App">
      <div className="container">
        <header className="app-header">
          <h1>AI Form Generator</h1>
          <p>Describe the form you want to create, and we'll generate it for you!</p>
        </header>

        <div className="card">
          <h2>Describe Your Form</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="description">
                Form Description <span className="required">*</span>
              </label>
              <textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., A contact form with name, email, phone number, and message fields for a business website"
                rows={4}
                disabled={loading}
              />
            </div>

            {error && <div className="error">{error}</div>}

            <div className="button-group">
              <button type="submit" className="btn" disabled={loading}>
                {loading ? (
                  <>
                    <span className="spinner"></span>
                    Generating Form...
                  </>
                ) : (
                  'Generate Form'
                )}
              </button>
              
              {(description || generatedForm) && (
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={handleReset}
                  disabled={loading}
                >
                  Reset
                </button>
              )}
            </div>
          </form>
        </div>

        {generatedForm && (
          <div className="card preview-section">
            <h2 className="preview-title">{generatedForm.title}</h2>
            <p className="preview-description">{generatedForm.description}</p>
            
            <div className="form-preview">
              <h3>Form Preview</h3>
              <FormPreview 
                fields={generatedForm.fields} 
                onImproveQuestion={handleImproveQuestion}
                improvingField={improvingField}
              />
            </div>

            {/* Translation Section */}
            <div className="translation-section">
              <h3>Translate Form</h3>
              <div className="translation-controls">
                <select 
                  className="language-select"
                  onChange={(e) => e.target.value && handleTranslateForm(e.target.value)}
                  disabled={translating}
                >
                  <option value="">Select a language...</option>
                  <option value="Spanish">Spanish</option>
                  <option value="French">French</option>
                  <option value="German">German</option>
                  <option value="Chinese">Chinese</option>
                  <option value="Japanese">Japanese</option>
                  <option value="Korean">Korean</option>
                  <option value="Portuguese">Portuguese</option>
                  <option value="Italian">Italian</option>
                  <option value="Russian">Russian</option>
                  <option value="Arabic">Arabic</option>
                </select>
                {translating && (
                  <div className="translation-loading">
                    <span className="spinner"></span>
                    Translating...
                  </div>
                )}
              </div>
              
              {translatedForm && (
                <div className="translated-preview">
                  <h4>Translated Preview</h4>
                  <div className="translated-form">
                    <h5>{translatedForm.title}</h5>
                    <p>{translatedForm.description}</p>
                    <FormPreview fields={translatedForm.fields} />
                  </div>
                </div>
              )}
            </div>

            {!shareLink && (
              <div className="approval-section">
                <button 
                  className="btn btn-approve" 
                  onClick={handleApprove}
                  disabled={approving}
                >
                  {approving ? (
                    <>
                      <span className="spinner"></span>
                      Approving...
                    </>
                  ) : (
                    'Approve Form'
                  )}
                </button>
              </div>
            )}

            {shareLink && (
              <div className="share-section">
                <h3>✅ Form Approved!</h3>
                <p>Your form is now live and ready to share:</p>
                <div className="share-link-container">
                  <input 
                    type="text" 
                    value={shareLink} 
                    readOnly 
                    className="share-link-input"
                  />
                  <button 
                    className="btn btn-copy"
                    onClick={() => {
                      navigator.clipboard.writeText(shareLink);
                      // You could add a toast notification here
                    }}
                  >
                    Copy Link
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function FormPreview({ fields, onImproveQuestion, improvingField }) {
  const renderField = (field, index) => {
    const fieldId = `preview-${index}`;
    
    switch (field.type) {
      case 'textarea':
        return (
          <div key={index} className="field-preview">
            <div className="field-header">
              <label htmlFor={fieldId}>
                {field.label}
                {field.required && <span className="required"> *</span>}
              </label>
              {onImproveQuestion && (
                <button
                  type="button"
                  className="btn-improve"
                  onClick={() => onImproveQuestion(index)}
                  disabled={improvingField === index}
                >
                  {improvingField === index ? (
                    <>
                      <span className="spinner"></span>
                      Improving...
                    </>
                  ) : (
                    '✨ Improve'
                  )}
                </button>
              )}
            </div>
            <textarea
              id={fieldId}
              placeholder={field.placeholder}
              rows={4}
              disabled
            />
          </div>
        );

      case 'select':
        return (
          <div key={index} className="field-preview">
            <div className="field-header">
              <label htmlFor={fieldId}>
                {field.label}
                {field.required && <span className="required"> *</span>}
              </label>
              {onImproveQuestion && (
                <button
                  type="button"
                  className="btn-improve"
                  onClick={() => onImproveQuestion(index)}
                  disabled={improvingField === index}
                >
                  {improvingField === index ? (
                    <>
                      <span className="spinner"></span>
                      Improving...
                    </>
                  ) : (
                    '✨ Improve'
                  )}
                </button>
              )}
            </div>
            <select id={fieldId} disabled>
              <option value="">{field.placeholder}</option>
              {field.options.map((option, optIndex) => (
                <option key={optIndex} value={option}>{option}</option>
              ))}
            </select>
          </div>
        );

      case 'radio':
        return (
          <div key={index} className="field-preview">
            <div className="field-header">
              <label>
                {field.label}
                {field.required && <span className="required"> *</span>}
              </label>
              {onImproveQuestion && (
                <button
                  type="button"
                  className="btn-improve"
                  onClick={() => onImproveQuestion(index)}
                  disabled={improvingField === index}
                >
                  {improvingField === index ? (
                    <>
                      <span className="spinner"></span>
                      Improving...
                    </>
                  ) : (
                    '✨ Improve'
                  )}
                </button>
              )}
            </div>
            <div className="radio-group">
              {field.options.map((option, optIndex) => (
                <div key={optIndex} className="radio-item">
                  <input
                    type="radio"
                    id={`${fieldId}-${optIndex}`}
                    name={fieldId}
                    value={option}
                    disabled
                  />
                  <label htmlFor={`${fieldId}-${optIndex}`}>{option}</label>
                </div>
              ))}
            </div>
          </div>
        );

      case 'checkbox':
        return (
          <div key={index} className="field-preview">
            <div className="field-header">
              <label>
                {field.label}
                {field.required && <span className="required"> *</span>}
              </label>
              {onImproveQuestion && (
                <button
                  type="button"
                  className="btn-improve"
                  onClick={() => onImproveQuestion(index)}
                  disabled={improvingField === index}
                >
                  {improvingField === index ? (
                    <>
                      <span className="spinner"></span>
                      Improving...
                    </>
                  ) : (
                    '✨ Improve'
                  )}
                </button>
              )}
            </div>
            <div className="checkbox-group">
              {field.options.map((option, optIndex) => (
                <div key={optIndex} className="checkbox-item">
                  <input
                    type="checkbox"
                    id={`${fieldId}-${optIndex}`}
                    value={option}
                    disabled
                  />
                  <label htmlFor={`${fieldId}-${optIndex}`}>{option}</label>
                </div>
              ))}
            </div>
          </div>
        );

      default: // text, email, number
        return (
          <div key={index} className="field-preview">
            <div className="field-header">
              <label htmlFor={fieldId}>
                {field.label}
                {field.required && <span className="required"> *</span>}
              </label>
              {onImproveQuestion && (
                <button
                  type="button"
                  className="btn-improve"
                  onClick={() => onImproveQuestion(index)}
                  disabled={improvingField === index}
                >
                  {improvingField === index ? (
                    <>
                      <span className="spinner"></span>
                      Improving...
                    </>
                  ) : (
                    '✨ Improve'
                  )}
                </button>
              )}
            </div>
            <input
              type={field.type}
              id={fieldId}
              placeholder={field.placeholder}
              disabled
            />
          </div>
        );
    }
  };

  return (
    <form className="preview-form">
      {fields.map(renderField)}
      <div className="button-group">
        <button type="submit" className="btn" disabled>
          Submit Form
        </button>
      </div>
    </form>
  );
}

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/form/:formId" element={<FormPage />} />
      </Routes>
    </Router>
  );
}

export default App;
