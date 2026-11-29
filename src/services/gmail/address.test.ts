import { describe, expect, it } from 'vitest';
import { parseAddress, parseAddressList } from './address';

describe('parseAddress', () => {
  it.each([
    ['Ann <ann@x.io>', { name: 'Ann', email: 'ann@x.io' }],
    ['ann@x.io', { name: '', email: 'ann@x.io' }],
    ['<ann@x.io>', { name: '', email: 'ann@x.io' }],
    ['"Ann Lee" <ann@x.io>', { name: 'Ann Lee', email: 'ann@x.io' }],
    ["'Ann' <ann@x.io>", { name: 'Ann', email: 'ann@x.io' }],
    ['"Doe, Jane" <jane@x.io>', { name: 'Doe, Jane', email: 'jane@x.io' }],
    ['"Shop <Deals>" <deals@shop.io>', { name: 'Shop <Deals>', email: 'deals@shop.io' }],
    ['"Say \\"hi\\"" <hi@x.io>', { name: 'Say "hi"', email: 'hi@x.io' }],
    ['ann@x.io (Ann Lee)', { name: 'Ann Lee', email: 'ann@x.io' }],
    ['山田 太郎 <taro@例え.jp>', { name: '山田 太郎', email: 'taro@例え.jp' }],
    ['  Ann   Lee   <ann@x.io>  ', { name: 'Ann Lee', email: 'ann@x.io' }],
    ['', { name: '', email: '' }],
    ['   ', { name: '', email: '' }],
  ])('parses %s', (value, expected) => {
    expect(parseAddress(value)).toStrictEqual(expected);
  });
});

describe('parseAddressList', () => {
  it('splits on commas and semicolons outside quotes and angle brackets', () => {
    expect(parseAddressList('"Doe, Jane" <jane@x.io>, bob@y.io; Carl <carl@z.io>')).toStrictEqual([
      { name: 'Doe, Jane', email: 'jane@x.io' },
      { name: '', email: 'bob@y.io' },
      { name: 'Carl', email: 'carl@z.io' },
    ]);
  });

  it('keeps escaped quotes and commas inside a quoted name', () => {
    expect(parseAddressList('"Say \\"hi, there\\"" <q@x.io>, c@x.io')).toStrictEqual([
      { name: 'Say "hi, there"', email: 'q@x.io' },
      { name: '', email: 'c@x.io' },
    ]);
  });

  it('drops group names and empty groups', () => {
    expect(parseAddressList('undisclosed-recipients:;')).toStrictEqual([]);
    expect(parseAddressList('Team: ann@x.io, bob@y.io;')).toStrictEqual([
      { name: '', email: 'ann@x.io' },
      { name: '', email: 'bob@y.io' },
    ]);
  });

  it('ignores empty entries and trailing separators', () => {
    expect(parseAddressList('ann@x.io,, ,')).toStrictEqual([{ name: '', email: 'ann@x.io' }]);
  });
});
