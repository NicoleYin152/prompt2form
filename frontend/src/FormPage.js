import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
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
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit response. Please try again.');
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
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to export responses. Please try again.');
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
          <div key={index} className="field-group">
            <label htmlFor={fieldId}>
              {field.label}
              {field.required && <span className="required"> *</span>}
            </label>
            <textarea
              id={fieldId}
              value={value}
              onChange={(e) => handleInputChange(index, e.target.value)}
              placeholder={field.placeholder}
              rows={4}
              required={field.required}
            />
          </div>
        );

      case 'select':
        return (
          <div key={index} className="field-group">
            <label htmlFor={fieldId}>
              {field.label}
              {field.required && <span className="required"> *</span>}
            </label>
            <select 
              id={fieldId} 
              value={value}
              onChange={(e) => handleInputChange(index, e.target.value)}
              required={field.required}
            >
              <option value="">{field.placeholder}</option>
              {field.options.map((option, optIndex) => (
                <option key={optIndex} value={option}>{option}</option>
              ))}
            </select>
          </div>
        );

      case 'radio':
        return (
          <div key={index} className="field-group">
            <label>
              {field.label}
              {field.required && <span className="required"> *</span>}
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
                  />
                  <label htmlFor={`${fieldId}-${optIndex}`}>{option}</label>
                </div>
              ))}
            </div>
          </div>
        );

      case 'checkbox':
        return (
          <div key={index} className="field-group">
            <label>
              {field.label}
              {field.required && <span className="required"> *</span>}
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
                    />
                    <label htmlFor={`${fieldId}-${optIndex}`}>{option}</label>
                  </div>
                );
              })}
            </div>
          </div>
        );

      default: // text, email, number
        return (
          <div key={index} className="field-group">
            <label htmlFor={fieldId}>
              {field.label}
              {field.required && <span className="required"> *</span>}
            </label>
            <input
              type={field.type}
              id={fieldId}
              value={value}
              onChange={(e) => handleInputChange(index, e.target.value)}
              placeholder={field.placeholder}
              required={field.required}
            />
          </div>
        );
    }
  };

  if (loading) {
    return (
      <div className="App">
        <div className="container">
          <div className="loading">Loading form...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="App">
        <div className="container">
          <div className="error">{error}</div>
          <button className="btn" onClick={() => navigate('/')}>
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="App">
        <div className="container">
          <div className="error">Form not found</div>
          <button className="btn" onClick={() => navigate('/')}>
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="App">
        <div className="container">
          <div className="card">
            <h2>✅ Response Submitted Successfully!</h2>
            <p>Thank you for filling out the form.</p>
            <div className="button-group">
              <button className="btn" onClick={() => setSubmitted(false)}>
                Submit Another Response
              </button>
              <button className="btn btn-secondary" onClick={() => navigate('/')}>
                Back to Home
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="App">
      <div className="container">
        <header className="app-header">
          <h1>{form.title}</h1>
          <p>{form.description}</p>
        </header>

        <div className="card">
          <form onSubmit={handleSubmit} className="interactive-form">
            {form.fields.map(renderField)}
            
            {error && <div className="error">{error}</div>}
            
            <div className="button-group">
              <button type="submit" className="btn" disabled={submitting}>
                {submitting ? (
                  <>
                    <span className="spinner"></span>
                    Submitting...
                  </>
                ) : (
                  'Submit Response'
                )}
              </button>
            </div>
          </form>
        </div>

        <div className="card">
          <div className="responses-section">
            <h3>Form Management</h3>
            <div className="management-buttons">
              <button 
                className="btn btn-secondary"
                onClick={loadResponses}
                disabled={loadingResponses}
              >
                {loadingResponses ? (
                  <>
                    <span className="spinner"></span>
                    Loading...
                  </>
                ) : (
                  'View Responses'
                )}
              </button>
              
              {responsesData && responsesData.total_count > 0 && (
                <button 
                  className="btn btn-export"
                  onClick={handleExportResponses}
                  disabled={exporting}
                >
                  {exporting ? (
                    <>
                      <span className="spinner"></span>
                      Exporting...
                    </>
                  ) : (
                    '📊 Export Results'
                  )}
                </button>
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
        </div>
      </div>
    </div>
  );
}

export default FormPage;
