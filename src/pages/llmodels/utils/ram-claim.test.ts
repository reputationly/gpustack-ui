import { describe, expect, it } from 'vitest';
import {
  applyRamClaimToEnv,
  RAM_CLAIM_ENV_KEY,
  ramClaimGibFromEnv
} from './index';

const GIB = 1024 ** 3;

describe('ramClaimGibFromEnv', () => {
  it('没设时返回 null', () => {
    expect(ramClaimGibFromEnv(undefined)).toBeNull();
    expect(ramClaimGibFromEnv({})).toBeNull();
    expect(ramClaimGibFromEnv({ [RAM_CLAIM_ENV_KEY]: '' })).toBeNull();
  });

  it('裸字节换算成 GiB', () => {
    expect(ramClaimGibFromEnv({ [RAM_CLAIM_ENV_KEY]: String(192 * GIB) })).toBe(192);
  });

  it('带单位的写法也认', () => {
    expect(ramClaimGibFromEnv({ [RAM_CLAIM_ENV_KEY]: '192GiB' })).toBe(192);
    expect(ramClaimGibFromEnv({ [RAM_CLAIM_ENV_KEY]: '192G' })).toBe(192);
    expect(ramClaimGibFromEnv({ [RAM_CLAIM_ENV_KEY]: '192gib' })).toBe(192);
  });

  it('解析不出来时返回 null，不抛异常', () => {
    expect(ramClaimGibFromEnv({ [RAM_CLAIM_ENV_KEY]: 'abc' })).toBeNull();
  });
});

describe('applyRamClaimToEnv', () => {
  it('写入裸字节，不用带单位写法', () => {
    const env = applyRamClaimToEnv({ FOO: '1' }, 192);
    expect(env[RAM_CLAIM_ENV_KEY]).toBe(String(192 * GIB));
    expect(env.FOO).toBe('1'); // 其它 env 不能被冲掉
  });

  it('清空时删掉键，而不是留一个 0', () => {
    const env = applyRamClaimToEnv({ [RAM_CLAIM_ENV_KEY]: '1', FOO: '1' }, null);
    expect(env[RAM_CLAIM_ENV_KEY]).toBeUndefined();
    expect(env.FOO).toBe('1');
  });

  it('往返一致', () => {
    const env = applyRamClaimToEnv({}, 128);
    expect(ramClaimGibFromEnv(env)).toBe(128);
  });
});
