import { describe, expect, it } from 'vitest';
import {
  discordWebhookUrlSchema,
  ingestPayloadSchema,
  isValidDiscordWebhookUrl,
  safeRedirectPath,
  sanitizeIncomingCurrencies,
} from '@/lib/validators';

describe('discordWebhookUrlSchema / isValidDiscordWebhookUrl', () => {
  it('accepts valid discord.com and discordapp.com webhook URLs', () => {
    const validUrls = [
      'https://discord.com/api/webhooks/123456789012345678/AbCdEf_123-xyz',
      'https://discordapp.com/api/webhooks/987654321098765432/token_ABC-999',
    ];
    for (const url of validUrls) {
      expect(isValidDiscordWebhookUrl(url)).toBe(true);
      expect(discordWebhookUrlSchema.safeParse(url).success).toBe(true);
    }
  });

  it('rejects non-HTTPS, SSRF targets, wrong hosts, credentials, ports, and non-webhook paths', () => {
    const invalidUrls = [
      'http://discord.com/api/webhooks/123456/token',
      'https://evil.com/api/webhooks/123456/token',
      'https://discord.com.evil.com/api/webhooks/123456/token',
      'https://169.254.169.254/latest/meta-data/',
      'https://localhost/api/webhooks/123456/token',
      'https://discord.com:8443/api/webhooks/123456/token',
      'https://user:pass@discord.com/api/webhooks/123456/token',
      'https://discord.com/api/v10/channels/123456/messages',
      'https://discord.com/api/webhooks/not-a-number/token',
      'https://discord.com/api/webhooks/123456/',
      'not-a-url',
    ];
    for (const url of invalidUrls) {
      expect(isValidDiscordWebhookUrl(url)).toBe(false);
      expect(discordWebhookUrlSchema.safeParse(url).success).toBe(false);
    }
  });
});

describe('safeRedirectPath', () => {
  const origin = 'https://aad-hazel.vercel.app';

  it('allows safe relative paths with query and hash', () => {
    expect(safeRedirectPath('/dashboard', origin)).toBe('/dashboard');
    expect(safeRedirectPath('/share/abc?hours=24#top', origin)).toBe('/share/abc?hours=24#top');
    expect(safeRedirectPath('/', origin)).toBe('/');
  });

  it('blocks open redirects and malformed inputs', () => {
    expect(safeRedirectPath('//evil.com', origin)).toBe('/');
    expect(safeRedirectPath('//evil.com/path', origin)).toBe('/');
    expect(safeRedirectPath('/\\evil.com', origin)).toBe('/');
    expect(safeRedirectPath('@evil.com', origin)).toBe('/');
    expect(safeRedirectPath('https://evil.com/phish', origin)).toBe('/');
    expect(safeRedirectPath('javascript:alert(1)', origin)).toBe('/');
    expect(safeRedirectPath('', origin)).toBe('/');
    expect(safeRedirectPath(null, origin)).toBe('/');
    expect(safeRedirectPath(undefined, origin)).toBe('/');
  });
});

describe('ingestPayloadSchema', () => {
  it('accepts valid heartbeat and run_complete payloads', () => {
    const heartbeat = ingestPayloadSchema.safeParse({
      event_type: 'heartbeat',
      client_version: '2.1.0',
      bot_name: 'FarmBot-1',
      status: 'farming',
      current_wave: 15,
      currencies: { gems: 12000, gold: 50000 },
    });
    expect(heartbeat.success).toBe(true);
    if (heartbeat.success) {
      expect(heartbeat.data.current_wave).toBe('15');
    }

    const runComplete = ingestPayloadSchema.safeParse({
      event_type: 'run_complete',
      run_id: 'run-uuid-001',
      bot_name: 'FarmBot-1',
      mode: 'Dungeon',
      map_name: 'Ant Kingdom',
      result: 'Win',
      duration_sec: 320,
      rewards: [{ name: 'Gems', amount: 150, category: 'currency', rarity: 'common', mod_count: 3 }],
    });
    expect(runComplete.success).toBe(true);
  });

  it('rejects invalid status, event_type, result, and out-of-bounds values', () => {
    expect(ingestPayloadSchema.safeParse({ status: 'hacked' }).success).toBe(false);
    expect(ingestPayloadSchema.safeParse({ event_type: 'admin_override' }).success).toBe(false);
    expect(ingestPayloadSchema.safeParse({ result: 'Draw' }).success).toBe(false);
    expect(ingestPayloadSchema.safeParse({ duration_sec: -5 }).success).toBe(false);
    expect(ingestPayloadSchema.safeParse({ roblox_user_id: -1 }).success).toBe(false);
  });
});

describe('sanitizeIncomingCurrencies', () => {
  it('strips reserved keys (_team, _units, __proto__, constructor, prototype) and extracts valid _tower/_battlepass', () => {
    const raw = JSON.parse(
      JSON.stringify({
        gems: 5000,
        gold: 120000,
        _team: [{ name: 'Injected' }],
        _units: [{ name: 'Injected' }],
        __proto__: { polluted: true },
        constructor: 'bad',
        prototype: 'bad',
        _tower: { infinite_room: 50, season: 'S4' },
        _battlepass: { level: 25, premium: true },
        nestedObject: { shouldBeDropped: true },
      })
    ) as Record<string, unknown>;

    const { currencies, tower } = sanitizeIncomingCurrencies(raw);

    expect(currencies.gems).toBe(5000);
    expect(currencies.gold).toBe(120000);
    expect(currencies._battlepass).toEqual({ level: 25, premium: true });
    expect(tower).toEqual({ infinite_room: 50, season: 'S4' });

    expect('_team' in currencies).toBe(false);
    expect('_units' in currencies).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(currencies, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(currencies, 'constructor')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(currencies, 'prototype')).toBe(false);
    expect('nestedObject' in currencies).toBe(false);
    expect('_tower' in currencies).toBe(false);
  });

  it('accepts full _battlepass payloads including tiers and seasons arrays', () => {
    const { currencies } = sanitizeIncomingCurrencies({
      _battlepass: {
        season_id: 'sniper_december',
        season_name: 'Sniper December',
        xp: 31250,
        has_premium: false,
        level: 40,
        max_level: 50,
        normal_claimed: 40,
        premium_claimed: 0,
        tiers: [
          {
            tier: 1,
            xp_req: 500,
            normal: 'Gems x150',
            premium: null,
            n_claimed: true,
            p_claimed: false,
          },
        ],
        seasons: [
          {
            id: 'sniper_december',
            name: 'Sniper December',
            xp: 31250,
            has_premium: false,
            normal_claimed: 40,
            premium_claimed: 0,
          },
        ],
      },
    });
    expect(currencies._battlepass).toMatchObject({
      season_id: 'sniper_december',
      season_name: 'Sniper December',
      xp: 31250,
      has_premium: false,
      level: 40,
      max_level: 50,
    });
  });

  it('accepts Heaven\'s Stadium Daily Boost and Host Keys fields in _tower', () => {
    const { tower } = sanitizeIncomingCurrencies({
      _tower: {
        arena_floor: 200,
        arena_best: 200,
        arena_hp: 690,
        arena_max_hp: 690,
        arena_sr: 25,
        arena_sr_cap: 25,
        arena_keys: 40,
        arena_keys_max: 56,
        arena_keys_rate: 28,
        arena_keys_max_rate: true,
        arena_boost_used: true,
        arena_boost_label: 'x3 Candies & Odds',
        arena_reset_at: 1797897600,
      },
    });
    expect(tower).toMatchObject({
      arena_keys: 40,
      arena_keys_max: 56,
      arena_keys_rate: 28,
      arena_keys_max_rate: true,
      arena_boost_used: true,
      arena_boost_label: 'x3 Candies & Odds',
      arena_reset_at: 1797897600,
    });
  });

  it('ignores malformed _tower payloads', () => {
    const { tower } = sanitizeIncomingCurrencies({
      gems: 100,
      _tower: { infinite_room: -10, unknown_key: 'bad' },
    });
    expect(tower).toBeNull();
  });
});
