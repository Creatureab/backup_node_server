const express = require('express');
const emailService = require('./emailService');
const monitor = require('./monitor');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Initialize email service
emailService.initialize().then(() => {
  // Start monitoring after email service is ready
  monitor.startMonitoring();
}).catch(error => {
  console.error('Failed to initialize email service:', error);
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Get monitoring status
app.get('/status', (req, res) => {
  const status = monitor.getStatus();
  res.json({
    status: 'ok',
    websites: status,
    timestamp: new Date().toISOString()
  });
});

// Manual check endpoint
app.post('/check', async (req, res) => {
  const { url } = req.body;
  if (!url) {
    return res.status(400).json({ error: 'URL is required' });
  }

  try {
    const result = await monitor.checkWebsite({ url, name: url, expectedStatus: 200 });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Test email endpoint
app.post('/test-email', async (req, res) => {
  try {
    const testWebsite = {
      name: 'Test Website',
      url: 'https://test-example.com',
      lastError: 'This is a test alert - system is working correctly!'
    };
    
    await emailService.sendAlert(testWebsite);
    res.json({ 
      success: true, 
      message: 'Test email sent! Check your inbox.',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Diagnostic endpoint
app.get('/diagnose', (req, res) => {
  const config = require('./config');
  const diagnosis = {
    emailService: {
      transporterInitialized: emailService.transporter !== null,
      hasHost: !!config.email.host,
      hasService: !!config.email.service,
      hasUser: !!config.email.user,
      hasPassword: !!config.email.password,
      hasFrom: !!config.email.from,
      recipientCount: config.email.to ? config.email.to.length : 0,
      recipients: config.email.to || []
    },
    environment: {
      hasSmtpHost: !!process.env.SMTP_HOST,
      hasSmtpPort: !!process.env.SMTP_PORT,
      hasEmailUser: !!process.env.EMAIL_USER,
      hasEmailPassword: !!process.env.EMAIL_PASSWORD,
      hasDeveloperEmails: !!process.env.DEVELOPER_EMAILS
    },
    monitoring: monitor.getStatus(),
    issues: []
  };

  // Check for issues
  if (!emailService.transporter) {
    diagnosis.issues.push('Email transporter not initialized');
  }
  if (!config.email.user || !config.email.password) {
    diagnosis.issues.push('Email credentials (EMAIL_USER/EMAIL_PASSWORD) not configured');
  }
  if (!config.email.to || config.email.to.length === 0) {
    diagnosis.issues.push('No recipient emails configured (DEVELOPER_EMAILS not set)');
  }
  if (!config.email.from) {
    diagnosis.issues.push('Email FROM address not configured (EMAIL_FROM not set)');
  }
  if (!config.email.host && !config.email.service) {
    diagnosis.issues.push('No SMTP host or email service configured');
  }

  res.json(diagnosis);
});

// Force check all websites endpoint
app.post('/force-check', async (req, res) => {
  const config = require('./config');
  const results = [];
  
  for (const website of config.websites) {
    try {
      const result = await monitor.checkWebsite(website);
      results.push({
        website: website.name,
        url: website.url,
        result: result
      });
    } catch (error) {
      results.push({
        website: website.name,
        url: website.url,
        error: error.message
      });
    }
  }
  
  res.json({
    success: true,
    results: results,
    timestamp: new Date().toISOString()
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Monitoring server running on port ${PORT}`);
  console.log(`Status endpoint: http://localhost:${PORT}/status`);
});