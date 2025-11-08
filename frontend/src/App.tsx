import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

const API_BASE_URL = 'http://localhost:3001/api';

interface Job {
  jobId: string;
  fileName: string;
  status: string;
  uploadTimestamp: string;
  completedTimestamp?: string;
  outputLocation?: string;
  errorMessage?: string;
}

function App() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');

  // Configure axios with timeout and error handling
  const apiClient = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000,
    headers: {
      'Content-Type': 'application/json'
    }
  });

  useEffect(() => {
    fetchJobs();
    const interval = setInterval(fetchJobs, 5000); // Refresh every 5 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchJobs = async () => {
    try {
      const response = await apiClient.get('/jobs');
      setJobs(response.data);
    } catch (error) {
      console.error('Failed to fetch jobs:', error);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.name.toLowerCase().endsWith('.parquet')) {
        setMessage('Please select a parquet file');
        return;
      }
      setSelectedFile(file);
      setMessage('');
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setMessage('Please select a file first');
      return;
    }

    setUploading(true);
    setMessage('');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await apiClient.post('/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      setMessage(`File uploaded successfully! Job ID: ${response.data.jobId}`);
      setSelectedFile(null);
      
      // Reset file input
      const fileInput = document.getElementById('fileInput') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
      
      fetchJobs();
    } catch (error: any) {
      setMessage(`Upload failed: ${error.response?.data?.error || error.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleStartJob = async (jobId: string) => {
    try {
      await apiClient.post('/jobs/start', { jobId });
      setMessage(`ETL job started for ${jobId}`);
      fetchJobs();
    } catch (error: any) {
      setMessage(`Failed to start job: ${error.response?.data?.error || error.message}`);
    }
  };

  const handleDownload = async (jobId: string) => {
    try {
      const response = await apiClient.get(`/jobs/${jobId}/output`);
      const { downloadUrl, fileName } = response.data;
      
      // Create a temporary link to download the file
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      setMessage(`Download started for ${fileName}`);
    } catch (error: any) {
      setMessage(`Download failed: ${error.response?.data?.error || error.message}`);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'COMPLETED': return '#4CAF50';
      case 'RUNNING': return '#FF9800';
      case 'FAILED': return '#F44336';
      default: return '#2196F3';
    }
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>ETL Pipeline Dashboard</h1>
        <p>Upload parquet files and transform them to JSON</p>
      </header>

      <main className="main-content">
        {/* File Upload Section */}
        <section className="upload-section">
          <h2>Upload Parquet File</h2>
          <div className="upload-container">
            <input
              id="fileInput"
              type="file"
              accept=".parquet"
              onChange={handleFileSelect}
              className="file-input"
            />
            <button
              onClick={handleUpload}
              disabled={!selectedFile || uploading}
              className="upload-button"
            >
              {uploading ? 'Uploading...' : 'Upload File'}
            </button>
          </div>
          {selectedFile && (
            <p className="selected-file">Selected: {selectedFile.name}</p>
          )}
        </section>

        {/* Message Display */}
        {message && (
          <div className={`message ${message.includes('failed') || message.includes('Failed') ? 'error' : 'success'}`}>
            {message}
          </div>
        )}

        {/* Jobs List Section */}
        <section className="jobs-section">
          <h2>ETL Jobs</h2>
          {jobs.length === 0 ? (
            <p className="no-jobs">No jobs found. Upload a parquet file to get started.</p>
          ) : (
            <div className="jobs-grid">
              {jobs.map((job) => (
                <div key={job.jobId} className="job-card">
                  <div className="job-header">
                    <h3>{job.fileName}</h3>
                    <span 
                      className="status-badge"
                      style={{ backgroundColor: getStatusColor(job.status) }}
                    >
                      {job.status}
                    </span>
                  </div>
                  
                  <div className="job-details">
                    <p><strong>Job ID:</strong> {job.jobId}</p>
                    <p><strong>Uploaded:</strong> {new Date(job.uploadTimestamp).toLocaleString()}</p>
                    {job.completedTimestamp && (
                      <p><strong>Completed:</strong> {new Date(job.completedTimestamp).toLocaleString()}</p>
                    )}
                    {job.errorMessage && (
                      <p className="error-message"><strong>Error:</strong> {job.errorMessage}</p>
                    )}
                  </div>

                  <div className="job-actions">
                    {job.status === 'PENDING' && (
                      <button
                        onClick={() => handleStartJob(job.jobId)}
                        className="action-button start-button"
                      >
                        Start ETL Job
                      </button>
                    )}
                    {job.status === 'COMPLETED' && (
                      <button
                        onClick={() => handleDownload(job.jobId)}
                        className="action-button download-button"
                      >
                        Download JSON
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
