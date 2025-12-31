const axios = require('axios');
const config = require('./config');
const emailService = require('./emailService');

class WebsiteMonitor {
  constructor() {
    this.websites = config.websites;
    this.statusMap = new Map(); // Track status of each website
    this.failureCount = new Map(); // Track consecutive failures
  }

  async checkWebsite(website) {
    try {
      const response = await axios.get(website.url, {
        timeout: config.monitoring.timeout,
        validateStatus: (status) => status < 500 // Accept any status < 500
      });

      const isHealthy = response.status === website.expectedStatus;

      if (isHealthy) {
        // Website is up
        const wasDown = this.statusMap.get(website.url) === 'down';
        this.statusMap.set(website.url, 'up');
        this.failureCount.set(website.url, 0);

        // Send recovery alert if it was previously down
        if (wasDown) {
          await emailService.sendRecoveryAlert(website);
        }

        console.log(`${website.name} is UP (${response.status})`);
        return { status: 'up', response };
      } else {
        // Unexpected status code
        throw new Error(`Unexpected status code: ${response.status}`);
      }
    } catch (error) {
      // Website is down or error occurred
      const currentFailures = (this.failureCount.get(website.url) || 0) + 1;
      this.failureCount.set(website.url, currentFailures);

      const errorMessage = error.response 
        ? `HTTP ${error.response.status}: ${error.response.statusText}`
        : error.message || 'Connection failed';

      website.lastError = errorMessage;

      console.log(`${website.name} check failed (${currentFailures}/${config.monitoring.retryAttempts}): ${errorMessage}`);

      // Only alert after retry attempts
      if (currentFailures >= config.monitoring.retryAttempts) {
        const previousStatus = this.statusMap.get(website.url);
        const wasUp = previousStatus === 'up';
        const wasUnknown = !previousStatus || previousStatus === 'unknown';
        
        // Mark as down
        this.statusMap.set(website.url, 'down');

        // Send alert if:
        // 1. Site was previously up (went from up to down)
        // 2. Site status was unknown (first time checking and it's down)
        if (wasUp || wasUnknown) {
          console.log(`Sending alert for ${website.name} - Status changed from ${previousStatus || 'unknown'} to down`);
          await emailService.sendAlert(website);
        } else {
          console.log(`Skipping alert for ${website.name} - Already marked as down (cooldown or duplicate prevention)`);
        }
      }

      return { status: 'down', error: errorMessage };
    }
  }

  async startMonitoring() {
    console.log(`Starting monitoring for ${this.websites.length} website(s)...`);

    // Initial check
    for (const website of this.websites) {
      await this.checkWebsite(website);
    }

    // Set up interval checks for each website
    this.websites.forEach(website => {
      setInterval(async () => {
        await this.checkWebsite(website);
      }, website.checkInterval);
    });
  }

  getStatus() {
    const status = {};
    this.websites.forEach(website => {
      status[website.url] = {
        name: website.name,
        status: this.statusMap.get(website.url) || 'unknown',
        failures: this.failureCount.get(website.url) || 0
      };
    });
    return status;
  }
}

module.exports = new WebsiteMonitor();