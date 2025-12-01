interface URLMapping {
  id: string;
  originalUrl: string;
  shortCode: string;
  createdAt: Date;
  clicks: number;
  lastAccessed?: Date | undefined;
  expiresAt?: Date | undefined;
  customAlias?: string | undefined;
}

interface AnalyticsData {
  totalUrls: number;
  totalClicks: number;
  mostClicked: URLMapping | null | undefined;
  recentlyCreated: URLMapping[];
}

class URLShortener {
  private urls: Map<string, URLMapping> = new Map();
  private customAliases: Set<string> = new Set();
  private readonly baseUrl: string;

  constructor(baseUrl: string = 'https://short.link') {
    this.baseUrl = baseUrl;
  }

  createShortUrl(
    originalUrl: string,
    customAlias?: string,
    expiresInDays?: number
  ): URLMapping {
    if (!this.isValidUrl(originalUrl)) {
      throw new Error('URL tidak valid');
    }

    if (customAlias && this.customAliases.has(customAlias)) {
      throw new Error('Alias sudah digunakan');
    }

    const shortCode = customAlias || this.generateShortCode();
    const id = this.generateId();

    const expiresAt: Date | undefined = expiresInDays
      ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
      : undefined;

    const mapping: URLMapping = {
      id,
      originalUrl,
      shortCode,
      createdAt: new Date(),
      clicks: 0,
      expiresAt: expiresAt,
      customAlias: customAlias,
      lastAccessed: undefined,
    };

    this.urls.set(shortCode, mapping);
    if (customAlias) {
      this.customAliases.add(customAlias);
    }

    return mapping;
  }

  getOriginalUrl(shortCode: string): string | null {
    const mapping = this.urls.get(shortCode);

    if (!mapping) {
      return null;
    }

    if (mapping.expiresAt && new Date() > mapping.expiresAt) {
      this.deleteUrl(shortCode);
      return null;
    }

    mapping.clicks++;
    mapping.lastAccessed = new Date();

    return mapping.originalUrl;
  }

  deleteUrl(shortCode: string): boolean {
    const mapping = this.urls.get(shortCode);
    if (!mapping) {
      return false;
    }

    if (mapping.customAlias) {
      this.customAliases.delete(mapping.customAlias);
    }

    return this.urls.delete(shortCode);
  }

  getUrlInfo(shortCode: string): URLMapping | null {
    const mapping = this.urls.get(shortCode);
    if (!mapping) {
      return null;
    }

    if (mapping.expiresAt && new Date() > mapping.expiresAt) {
      this.deleteUrl(shortCode);
      return null;
    }

    return mapping;
  }

  getAnalytics(): AnalyticsData {
    const allMappings = Array.from(this.urls.values());
    const totalClicks = allMappings.reduce((sum, m) => sum + m.clicks, 0);

    const sortedByClicks = [...allMappings].sort((a, b) => b.clicks - a.clicks);
    const mostClicked: URLMapping | null | undefined = sortedByClicks.length > 0 ? sortedByClicks[0] : undefined;

    const recentlyCreated = [...allMappings]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 5);

    return {
      totalUrls: this.urls.size,
      totalClicks,
      mostClicked,
      recentlyCreated,
    };
  }

  getTopUrls(limit: number = 10): URLMapping[] {
    return Array.from(this.urls.values())
      .sort((a, b) => b.clicks - a.clicks)
      .slice(0, limit);
  }

  searchUrls(query: string): URLMapping[] {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.urls.values()).filter(
      (mapping) =>
        mapping.originalUrl.toLowerCase().includes(lowerQuery) ||
        mapping.shortCode.toLowerCase().includes(lowerQuery) ||
        (mapping.customAlias &&
          mapping.customAlias.toLowerCase().includes(lowerQuery))
    );
  }

  cleanupExpired(): number {
    const now = new Date();
    let removed = 0;

    this.urls.forEach((mapping, shortCode) => {
      if (mapping.expiresAt && now > mapping.expiresAt) {
        this.deleteUrl(shortCode);
        removed++;
      }
    });

    return removed;
  }

  exportData(): string {
    const data = Array.from(this.urls.values());
    return JSON.stringify(data, null, 2);
  }

  importData(jsonData: string): void {
    const data = JSON.parse(jsonData) as URLMapping[];
    data.forEach((mapping) => {
      mapping.createdAt = new Date(mapping.createdAt);
      if (mapping.lastAccessed) {
        mapping.lastAccessed = new Date(mapping.lastAccessed);
      }
      if (mapping.expiresAt) {
        mapping.expiresAt = new Date(mapping.expiresAt);
      }
      this.urls.set(mapping.shortCode, mapping);
      if (mapping.customAlias) {
        this.customAliases.add(mapping.customAlias);
      }
    });
  }

  getFullShortUrl(shortCode: string): string {
    return `${this.baseUrl}/${shortCode}`;
  }

  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  private generateShortCode(): string {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return this.urls.has(code) ? this.generateShortCode() : code;
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

const shortener = new URLShortener('https://mylink.io');

console.log('=== URL Shortener Demo ===\n');

const url1 = shortener.createShortUrl('https://github.com/user/awesome-project');
console.log('Short URL created:');
console.log(`${url1.originalUrl} -> ${shortener.getFullShortUrl(url1.shortCode)}`);

const url2 = shortener.createShortUrl(
  'https://docs.example.com/api/documentation',
  'api-docs'
);
console.log(`\nCustom alias: ${shortener.getFullShortUrl(url2.shortCode)}`);

const url3 = shortener.createShortUrl(
  'https://promo.site.com/limited-offer',
  'promo',
  7
);
console.log(`\nExpiring URL (7 days): ${shortener.getFullShortUrl(url3.shortCode)}`);

console.log('\n--- Simulating clicks ---');
for (let i = 0; i < 5; i++) {
  shortener.getOriginalUrl(url1.shortCode);
}
for (let i = 0; i < 3; i++) {
  shortener.getOriginalUrl(url2.shortCode);
}
console.log('Clicks simulated');

console.log('\n--- Analytics ---');
const analytics = shortener.getAnalytics();
console.log(`Total URLs: ${analytics.totalUrls}`);
console.log(`Total clicks: ${analytics.totalClicks}`);
if (analytics.mostClicked) {
  console.log(
    `Most clicked: ${analytics.mostClicked.shortCode} (${analytics.mostClicked.clicks} clicks)`
  );
}

console.log('\n--- Top URLs ---');
shortener.getTopUrls(3).forEach((url, index) => {
  console.log(`${index + 1}. ${url.shortCode} - ${url.clicks} clicks`);
});

console.log('\n--- URL Info ---');
const info = shortener.getUrlInfo(url1.shortCode);
if (info) {
  console.log(`Short code: ${info.shortCode}`);
  console.log(`Original: ${info.originalUrl}`);
  console.log(`Created: ${info.createdAt.toLocaleString()}`);
  console.log(`Clicks: ${info.clicks}`);
  if (info.lastAccessed) {
    console.log(`Last accessed: ${info.lastAccessed.toLocaleString()}`);
  }
}

console.log('\n--- Search ---');
const searchResults = shortener.searchUrls('github');
console.log(`Found ${searchResults.length} URLs containing "github"`);
searchResults.forEach((result) => {
  console.log(`- ${result.shortCode}: ${result.originalUrl}`);
});

export type { URLMapping, AnalyticsData };
export { URLShortener };