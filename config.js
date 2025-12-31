require('dotenv').config();

module.exports = {
  // Websites to monitor
  websites: [
    {
        name: 'KAGA - King Abdullah Gardens',
        url: 'https://www.kaga.sa/',
        expectedStatus: 200,
        checkInterval: 60000 // Check every 1 minute
    }
  ],

  // Email configuration (supports both SMTP and service-based)
  email: {
    // SMTP Configuration (preferred)
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true' || false, // true for 465, false for other ports
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD
    },
    // Service-based configuration (fallback if SMTP not configured)
    service: process.env.EMAIL_SERVICE || 'gmail', // gmail, outlook, etc.
    user: process.env.EMAIL_USER,
    password: process.env.EMAIL_PASSWORD,
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to: process.env.DEVELOPER_EMAILS ? process.env.DEVELOPER_EMAILS.split(',').map(email => email.trim()) : []
  },

  // Monitoring settings
  monitoring: {
    timeout: 10000, // 10 seconds timeout for requests
    retryAttempts: 3, // Number of failed attempts before alerting
    alertCooldown: 300000 // 5 minutes - don't send duplicate alerts
  }
};