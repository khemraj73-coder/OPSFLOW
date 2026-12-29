// OPSFLOW - Cross-Platform Application Core
// सबै प्लेटफर्म: Windows, Mac, Linux, Web, Android, iOS

import { createApp } from './apps/core/app.js';

const OPSFLOW_VERSION = "2.0.0";

class OPSFLOWPlatform {
  constructor() {
    this.version = OPSFLOW_VERSION;
    this.platform = this.detectPlatform();
    this.app = null;
  }

  detectPlatform() {
    if (typeof window !== 'undefined') {
      const ua = navigator.userAgent;
      if (ua.includes('Android')) return 'Android';
      if (ua.includes('iPhone') || ua.includes('iPad')) return 'iOS';
      if (ua.includes('Mac')) return 'Mac';
      if (ua.includes('Windows')) return 'Windows';
      if (ua.includes('Linux')) return 'Linux';
      return 'Web';
    }
    return 'Node';
  }

  async init() {
    console.log(`OPSFLOW v${this.version} - प्लेटफर्म: ${this.platform}`);
    this.app = createApp();
    await this.app.mount();
  }
}

export const opsflow = new OPSFLOWPlatform();
