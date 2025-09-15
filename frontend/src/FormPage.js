import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import Button from './components/Button';
import { Input, TextArea, Select } from './components/Input';
import Card from './components/Card';
import Toast from './components/Toast';
import './App.css';

const API_BASE_URL = process.env.NODE_ENV === 'production' 
  ? 'https://your-backend-url.com' 
  : 'http://localhost:8000';

function FormPage() {
  const { formId } = useParams();
  const navigate = useNavigate();
  
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [responses, setResponses] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [showResponses, setShowResponses] = useState(false);
  const [responsesData, setResponsesData] = useState(null);
  const [loadingResponses, setLoadingResponses] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  const showToast = (message, type = 'info') => {
    setToast({ show: true, message, type });
  };

  const hideToast = () => {
    setToast({ show: false, message: '', type: 'info' });
  };

  useEffect(() => {
    loadForm();
  }, [formId]);

  const loadForm = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await axios.get(`${API_BASE_URL}/form/${formId}`);
      setForm(response.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load form. Please check the URL.');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (fieldIndex, value) => {
    setResponses(prev => ({
      ...prev,
      [fieldIndex]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!form) return;

    setSubmitting(true);
    setError(null);

    try {
      await axios.post(`${API_BASE_URL}/submit-response/${formId}`, {
        responses: responses
      });
      setSubmitted(true);
      showToast('Response submitted successfully!', 'success');
    } catch (err) {
      const errorMessage = err.response?.data?.detail || 'Failed to submit response. Please try again.';
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const loadResponses = async () => {
    try {
      setLoadingResponses(true);
      setError(null);
      const response = await axios.get(`${API_BASE_URL}/get-responses/${formId}`);
      setResponsesData(response.data);
      setShowResponses(true);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load responses.');
    } finally {
      setLoadingResponses(false);
    }
  };

  const handleExportResponses = async () => {
    try {
      setExporting(true);
      setError(null);
      
      const response = await axios.get(`${API_BASE_URL}/export-responses/${formId}`, {
        responseType: 'blob'
      });
      
      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `form_${formId}_responses.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('CSV exported successfully!', 'success');
    } catch (err) {
      const errorMessage = err.response?.data?.detail || 'Failed to export responses. Please try again.';
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setExporting(false);
    }
  };

  const renderCountChart = (analytics) => {
    const data = Object.entries(analytics.data.counts).map(([name, value]) => ({
      name,
      value
    }));

    return (
      <div className="chart-container">
        <h4>{analytics.field_label}</h4>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="value" fill="#8884d8" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  };

  const renderPieChart = (analytics) => {
    const data = Object.entries(analytics.data.counts).map(([name, value]) => ({
      name,
      value
    }));

    const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D'];

    return (
      <div className="chart-container">
        <h4>{analytics.field_label}</h4>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              outerRadius={80}
              fill="#8884d8"
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
      </div>
    );
  };

  const renderAverageDisplay = (analytics) => {
    return (
      <div className="average-display">
        <h4>{analytics.field_label}</h4>
        <div className="average-stats">
          <div className="stat-item">
            <span className="stat-label">Average:</span>
            <span className="stat-value">{analytics.data.average}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Min:</span>
            <span className="stat-value">{analytics.data.min}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Max:</span>
            <span className="stat-value">{analytics.data.max}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Count:</span>
            <span className="stat-value">{analytics.data.count}</span>
          </div>
        </div>
      </div>
    );
  };

  const renderField = (field, index) => {
    const fieldId = `field-${index}`;
    const value = responses[index] || '';
    
    switch (field.type) {
      case 'textarea':
        return (
          <TextArea
            key={index}
            label={field.label}
            value={value}
            onChange={(e) => handleInputChange(index, e.target.value)}
            placeholder={field.placeholder}
            rows={4}
            required={field.required}
          />
        );

      case 'select':
        return (
          <Select
            key={index}
            label={field.label}
            value={value}
            onChange={(e) => handleInputChange(index, e.target.value)}
            required={field.required}
          >
            <option value="">{field.placeholder}</option>
            {field.options.map((option, optIndex) => (
              <option key={optIndex} value={option}>{option}</option>
            ))}
          </Select>
        );

      case 'radio':
        return (
          <div key={index} className="input-group">
            <label className="input-label">
              {field.label}
              {field.required && <span className="input-required"> *</span>}
            </label>
            <div className="radio-group">
              {field.options.map((option, optIndex) => (
                <div key={optIndex} className="radio-item">
                  <input
                    type="radio"
                    id={`${fieldId}-${optIndex}`}
                    name={fieldId}
                    value={option}
                    checked={value === option}
                    onChange={(e) => handleInputChange(index, e.target.value)}
                    required={field.required}
                    className="radio-input"
                  />
                  <label htmlFor={`${fieldId}-${optIndex}`} className="radio-label">{option}</label>
                </div>
              ))}
            </div>
          </div>
        );

      case 'checkbox':
        return (
          <div key={index} className="input-group">
            <label className="input-label">
              {field.label}
              {field.required && <span className="input-required"> *</span>}
            </label>
            <div className="checkbox-group">
              {field.options.map((option, optIndex) => {
                const checkboxValue = value.includes ? value : [];
                return (
                  <div key={optIndex} className="checkbox-item">
                    <input
                      type="checkbox"
                      id={`${fieldId}-${optIndex}`}
                      value={option}
                      checked={checkboxValue.includes(option)}
                      onChange={(e) => {
                        const currentValues = checkboxValue;
                        if (e.target.checked) {
                          handleInputChange(index, [...currentValues, option]);
                        } else {
                          handleInputChange(index, currentValues.filter(v => v !== option));
                        }
                      }}
                      className="checkbox-input"
                    />
                    <label htmlFor={`${fieldId}-${optIndex}`} className="checkbox-label">{option}</label>
                  </div>
                );
              })}
            </div>
          </div>
        );

      default: // text, email, number
        return (
          <Input
            key={index}
            label={field.label}
            type={field.type}
            value={value}
            onChange={(e) => handleInputChange(index, e.target.value)}
            placeholder={field.placeholder}
            required={field.required}
          />
        );
    }
  };

  if (loading) {
    return (
      <div className="app">
        <div className="container">
          <Card className="loading-card">
            <div className="loading-content">
              <div className="loading-spinner"></div>
              <p>Loading form...</p>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="app">
        <div className="container">
          <Card className="error-card">
            <div className="error-content">
              <h2>Error</h2>
              <p>{error}</p>
              <Button onClick={() => navigate('/')}>
                Back to Home
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="app">
        <div className="container">
          <Card className="error-card">
            <div className="error-content">
              <h2>Form Not Found</h2>
              <p>The form you're looking for doesn't exist or has been removed.</p>
              <Button onClick={() => navigate('/')}>
                Back to Home
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="app">
        <div className="container">
          <Card className="form-page-card">
            <div className="success-content">
              <div className="success-icon">✅</div>
              <h2>Response Submitted Successfully!</h2>
              <p>Thank you for filling out the form.</p>
              <div className="button-group">
                <Button onClick={() => setSubmitted(false)}>
                  Submit Another Response
                </Button>
                <Button variant="secondary" onClick={() => navigate('/')}>
                  Back to Home
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <div className="container">
        <header className="form-header">
          <h1 className="form-title">{form.title}</h1>
          <p className="form-description">{form.description}</p>
        </header>

        <Card className="form-page-card">
          <form onSubmit={handleSubmit} className="interactive-form">
            {form.fields.map(renderField)}
            
            {error && <div className="error-message">{error}</div>}
            
            <div className="form-submit">
              <Button 
                type="submit" 
                loading={submitting}
                size="large"
                className="submit-button"
              >
                Submit Response
              </Button>
            </div>
          </form>
        </Card>

        <Card className="form-page-card">
          <div className="responses-section">
            <h3 className="section-title">Form Management</h3>
            <div className="management-buttons">
              <Button 
                variant="secondary"
                onClick={loadResponses}
                loading={loadingResponses}
              >
                View Responses
              </Button>
              
              {responsesData && responsesData.total_count > 0 && (
                <Button 
                  variant="primary"
                  onClick={handleExportResponses}
                  loading={exporting}
                >
                  📊 Export Results
                </Button>
              )}
            </div>
            
            {showResponses && responsesData && (
              <div className="responses-display">
                <h4>Analytics Dashboard ({responsesData.total_count} responses)</h4>
                {responsesData.responses.length === 0 ? (
                  <p>No responses yet.</p>
                ) : (
                  <>
                    {/* AI Summary Card */}
                    {responsesData.analytics && responsesData.analytics.ai_summary && (
                      <div className="ai-summary-card">
                        <h5>🤖 AI Summary</h5>
                        <p>{responsesData.analytics.ai_summary}</p>
                      </div>
                    )}

                    {/* Analytics Charts */}
                    {responsesData.analytics && responsesData.analytics.field_analytics && (
                      <div className="analytics-grid">
                        {responsesData.analytics.field_analytics.map((fieldAnalytics, index) => {
                          if (fieldAnalytics.analytics_type === "count") {
                            // Use bar chart for select/radio, pie chart for checkbox
                            return fieldAnalytics.field_type === "checkbox" 
                              ? renderPieChart(fieldAnalytics)
                              : renderCountChart(fieldAnalytics);
                          } else if (fieldAnalytics.analytics_type === "average") {
                            return renderAverageDisplay(fieldAnalytics);
                          }
                          return null;
                        })}
                      </div>
                    )}

                    {/* Raw Responses Table */}
                    <div className="raw-responses-section">
                      <h5>Raw Response Data</h5>
                      <div className="responses-table">
                        <table>
                          <thead>
                            <tr>
                              <th>Submitted At</th>
                              {form.fields.map((field, index) => (
                                <th key={index}>{field.label}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {responsesData.responses.map((response, responseIndex) => (
                              <tr key={responseIndex}>
                                <td>{new Date(response.submitted_at).toLocaleString()}</td>
                                {form.fields.map((field, fieldIndex) => (
                                  <td key={fieldIndex}>
                                    {Array.isArray(response.responses[fieldIndex]) 
                                      ? response.responses[fieldIndex].join(', ')
                                      : response.responses[fieldIndex] || '-'
                                    }
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </Card>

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

export default FormPage;
import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import Button from './components/Button';
import { Input, TextArea, Select } from './components/Input';
import Card from './components/Card';
import Toast from './components/Toast';

const API_BASE_URL = process.env.NODE_ENV === 'production' 
  ? 'https://your-backend-url.com' 
  : 'http://localhost:8000';

function FormPage() {
  const { formId } = useParams();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [responses, setResponses] = useState({});
  const [errors, setErrors] = useState({});
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  const showToast = (message, type = 'info') => {
    setToast({ show: true, message, type });
  };

  const hideToast = () => {
    setToast({ show: false, message: '', type: 'info' });
  };

  useEffect(() => {
    const fetchForm = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/form/${formId}`);
        setForm(response.data);
      } catch (error) {
        showToast('Form not found or not available', 'error');
      } finally {
        setLoading(false);
      }
    };

    if (formId) {
      fetchForm();
    }
  }, [formId]);

  const handleInputChange = (fieldIndex, value) => {
    setResponses(prev => ({
      ...prev,
      [fieldIndex]: value
    }));
    
    // Clear error when user starts typing
    if (errors[fieldIndex]) {
      setErrors(prev => ({
        ...prev,
        [fieldIndex]: null
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    form.fields.forEach((field, index) => {
      if (field.required && (!responses[index] || responses[index].toString().trim() === '')) {
        newErrors[index] = `${field.label} is required`;
      }
    });
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      showToast('Please fill in all required fields', 'error');
      return;
    }

    setSubmitting(true);

    try {
      await axios.post(`${API_BASE_URL}/submit-response/${formId}`, {
        responses
      });
      
      showToast('Form submitted successfully!', 'success');
      setResponses({});
    } catch (error) {
      showToast('Failed to submit form. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const renderField = (field, index) => {
    const fieldId = `field-${index}`;
    const value = responses[index] || '';
    const error = errors[index];

    switch (field.type) {
      case 'textarea':
        return (
          <TextArea
            key={index}
            label={field.label}
            required={field.required}
            value={value}
            onChange={(e) => handleInputChange(index, e.target.value)}
            placeholder={field.placeholder}
            rows={4}
            error={error}
          />
        );

      case 'select':
        return (
          <Select
            key={index}
            label={field.label}
            required={field.required}
            value={value}
            onChange={(e) => handleInputChange(index, e.target.value)}
            error={error}
          >
            <option value="">{field.placeholder || 'Select an option'}</option>
            {field.options.map((option, optIndex) => (
              <option key={optIndex} value={option}>{option}</option>
            ))}
          </Select>
        );

      case 'radio':
        return (
          <div key={index} className="input-group">
            <label className="input-label">
              {field.label}
              {field.required && <span className="input-required">*</span>}
            </label>
            <div className="radio-group">
              {field.options.map((option, optIndex) => (
                <div key={optIndex} className="radio-item">
                  <input
                    type="radio"
                    id={`${fieldId}-${optIndex}`}
                    name={fieldId}
                    value={option}
                    checked={value === option}
                    onChange={(e) => handleInputChange(index, e.target.value)}
                    className="radio-input"
                  />
                  <label htmlFor={`${fieldId}-${optIndex}`} className="radio-label">
                    {option}
                  </label>
                </div>
              ))}
            </div>
            {error && <span className="input-error">{error}</span>}
          </div>
        );

      case 'checkbox':
        return (
          <div key={index} className="input-group">
            <label className="input-label">
              {field.label}
              {field.required && <span className="input-required">*</span>}
            </label>
            <div className="checkbox-group">
              {field.options.map((option, optIndex) => {
                const isChecked = Array.isArray(value) ? value.includes(option) : false;
                
                return (
                  <div key={optIndex} className="checkbox-item">
                    <input
                      type="checkbox"
                      id={`${fieldId}-${optIndex}`}
                      value={option}
                      checked={isChecked}
                      onChange={(e) => {
                        const currentValues = Array.isArray(value) ? value : [];
                        if (e.target.checked) {
                          handleInputChange(index, [...currentValues, option]);
                        } else {
                          handleInputChange(index, currentValues.filter(v => v !== option));
                        }
                      }}
                      className="checkbox-input"
                    />
                    <label htmlFor={`${fieldId}-${optIndex}`} className="checkbox-label">
                      {option}
                    </label>
                  </div>
                );
              })}
            </div>
            {error && <span className="input-error">{error}</span>}
          </div>
        );

      default: // text, email, number
        return (
          <Input
            key={index}
            type={field.type}
            label={field.label}
            required={field.required}
            value={value}
            onChange={(e) => handleInputChange(index, e.target.value)}
            placeholder={field.placeholder}
            error={error}
          />
        );
    }
  };

  if (loading) {
    return (
      <div className="app">
        <div className="container">
          <Card className="loading-card">
            <div className="loading-content">
              <div className="loading-spinner"></div>
              <p>Loading form...</p>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="app">
        <div className="container">
          <Card className="error-card">
            <div className="error-content">
              <h2>Form Not Found</h2>
              <p>The form you're looking for doesn't exist or is no longer available.</p>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <div className="container">
        <Card className="form-page-card">
          <div className="form-header">
            <h1 className="form-title">{form.title}</h1>
            <p className="form-description">{form.description}</p>
          </div>

          <form onSubmit={handleSubmit} className="interactive-form">
            {form.fields.map(renderField)}
            
            <div className="form-submit">
              <Button 
                type="submit" 
                size="large"
                loading={submitting}
                className="submit-button"
              >
                Submit Form
              </Button>
            </div>
          </form>
        </Card>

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

export default FormPage;
