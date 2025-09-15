import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import axios from 'axios';
import FormPage from './FormPage';
import Button from './components/Button';
import { Input, TextArea, Select } from './components/Input';
import Card from './components/Card';
import Toast from './components/Toast';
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
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  const showToast = (message, type = 'info') => {
    setToast({ show: true, message, type });
  };

  const hideToast = () => {
    setToast({ show: false, message: '', type: 'info' });
  };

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
      showToast('Form generated successfully!', 'success');
    } catch (err) {
      const errorMessage = err.response?.data?.detail || 'Failed to generate form. Please try again.';
      setError(errorMessage);
      showToast(errorMessage, 'error');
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
      showToast('Form approved and ready to share!', 'success');
    } catch (err) {
      const errorMessage = err.response?.data?.detail || 'Failed to approve form. Please try again.';
      setError(errorMessage);
      showToast(errorMessage, 'error');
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
      showToast('Question improved successfully!', 'success');
    } catch (err) {
      const errorMessage = err.response?.data?.detail || 'Failed to improve question. Please try again.';
      setError(errorMessage);
      showToast(errorMessage, 'error');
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
      showToast(`Form translated to ${targetLanguage} successfully!`, 'success');
    } catch (err) {
      const errorMessage = err.response?.data?.detail || 'Failed to translate form. Please try again.';
      setError(errorMessage);
      showToast(errorMessage, 'error');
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
    <div className="app">
      <div className="container">
        <header className="app-header">
          <h1 className="app-title">AI Form Generator</h1>
          <p className="app-subtitle">Describe the form you want to create, and we'll generate it for you!</p>
        </header>

        <Card className="form-card">
          <h2 className="section-title">Describe Your Form</h2>
          <form onSubmit={handleSubmit} className="form">
            <TextArea
              label="Form Description"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., A contact form with name, email, phone number, and message fields for a business website"
              rows={4}
              disabled={loading}
              error={error}
            />

            <div className="button-group">
              <Button 
                type="submit" 
                loading={loading}
                disabled={!description.trim()}
              >
                Generate Form
              </Button>
              
              {(description || generatedForm) && (
                <Button 
                  type="button" 
                  variant="secondary"
                  onClick={handleReset}
                  disabled={loading}
                >
                  Reset
                </Button>
              )}
            </div>
          </form>
        </Card>

        {generatedForm && (
          <Card className="preview-card">
            <div className="preview-header">
              <h2 className="preview-title">{generatedForm.title}</h2>
              <p className="preview-description">{generatedForm.description}</p>
            </div>
            
            <div className="form-preview-section">
              <h3 className="section-title">Form Preview</h3>
              <FormPreview 
                fields={generatedForm.fields} 
                onImproveQuestion={handleImproveQuestion}
                improvingField={improvingField}
              />
            </div>

            <div className="translation-section">
              <h3 className="section-title">Translate Form</h3>
              <div className="translation-controls">
                <Select
                  onChange={(e) => e.target.value && handleTranslateForm(e.target.value)}
                  disabled={translating}
                  className="language-select"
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
                </Select>
                {translating && (
                  <div className="translation-loading">
                    <div className="loading-spinner"></div>
                    <span>Translating...</span>
                  </div>
                )}
              </div>
              
              {translatedForm && (
                <Card className="translated-preview" padding="medium">
                  <h4 className="translated-title">Translated Preview</h4>
                  <div className="translated-form">
                    <h5 className="translated-form-title">{translatedForm.title}</h5>
                    <p className="translated-form-description">{translatedForm.description}</p>
                    <FormPreview fields={translatedForm.fields} />
                  </div>
                </Card>
              )}
            </div>

            {!shareLink && (
              <div className="approval-section">
                <Button 
                  variant="success"
                  size="large"
                  onClick={handleApprove}
                  loading={approving}
                  className="approve-button"
                >
                  Approve Form
                </Button>
              </div>
            )}

            {shareLink && (
              <Card className="share-section" padding="medium">
                <div className="share-header">
                  <div className="success-icon">✅</div>
                  <h3 className="share-title">Form Approved!</h3>
                  <p className="share-description">Your form is now live and ready to share:</p>
                </div>
                <div className="share-link-container">
                  <Input 
                    value={shareLink} 
                    readOnly 
                    className="share-link-input"
                  />
                  <Button 
                    variant="secondary"
                    onClick={() => {
                      navigator.clipboard.writeText(shareLink);
                      showToast('Link copied to clipboard!', 'success');
                    }}
                  >
                    Copy Link
                  </Button>
                </div>
              </Card>
            )}
          </Card>
        )}

        <Toast 
          show={toast.show}
          message={toast.message}
          type={toast.type}
          onClose={hideToast}
        />
      </div>
    </div>
  );
}

function FormPreview({ fields, onImproveQuestion, improvingField }) {
  const renderField = (field, index) => {
    const fieldId = `preview-${index}`;
    
    const FieldWrapper = ({ children }) => (
      <div className="field-preview">
        <div className="field-header">
          <label htmlFor={fieldId} className="field-label">
            {field.label}
            {field.required && <span className="field-required"> *</span>}
          </label>
          {onImproveQuestion && (
            <Button
              variant="warning"
              size="small"
              onClick={() => onImproveQuestion(index)}
              loading={improvingField === index}
              className="improve-button"
            >
              ✨ Improve
            </Button>
          )}
        </div>
        {children}
      </div>
    );
    
    switch (field.type) {
      case 'textarea':
        return (
          <FieldWrapper key={index}>
            <textarea
              id={fieldId}
              placeholder={field.placeholder}
              rows={4}
              disabled
              className="preview-textarea"
            />
          </FieldWrapper>
        );

      case 'select':
        return (
          <FieldWrapper key={index}>
            <select id={fieldId} disabled className="preview-select">
              <option value="">{field.placeholder}</option>
              {field.options.map((option, optIndex) => (
                <option key={optIndex} value={option}>{option}</option>
              ))}
            </select>
          </FieldWrapper>
        );

      case 'radio':
        return (
          <FieldWrapper key={index}>
            <div className="radio-group">
              {field.options.map((option, optIndex) => (
                <div key={optIndex} className="radio-item">
                  <input
                    type="radio"
                    id={`${fieldId}-${optIndex}`}
                    name={fieldId}
                    value={option}
                    disabled
                    className="radio-input"
                  />
                  <label htmlFor={`${fieldId}-${optIndex}`} className="radio-label">{option}</label>
                </div>
              ))}
            </div>
          </FieldWrapper>
        );

      case 'checkbox':
        return (
          <FieldWrapper key={index}>
            <div className="checkbox-group">
              {field.options.map((option, optIndex) => (
                <div key={optIndex} className="checkbox-item">
                  <input
                    type="checkbox"
                    id={`${fieldId}-${optIndex}`}
                    value={option}
                    disabled
                    className="checkbox-input"
                  />
                  <label htmlFor={`${fieldId}-${optIndex}`} className="checkbox-label">{option}</label>
                </div>
              ))}
            </div>
          </FieldWrapper>
        );

      default: // text, email, number
        return (
          <FieldWrapper key={index}>
            <input
              type={field.type}
              id={fieldId}
              placeholder={field.placeholder}
              disabled
              className="preview-input"
            />
          </FieldWrapper>
        );
    }
  };

  return (
    <Card className="preview-form" padding="medium">
      {fields.map(renderField)}
      <div className="preview-submit">
        <Button disabled>
          Submit Form
        </Button>
      </div>
    </Card>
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
