import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Prose } from '../src/prose.ts';

function words(text: string): string {
  return new Prose(text)
    .words()
    .map((word) => word.text)
    .join('|');
}

test('words are found without the signs around them', () => {
  assert.equal(words('«Привет», мир! (Again)'), 'Привет|мир|Again');
});

test('a word knows its place in the text', () => {
  assert.deepEqual(new Prose('It is\nhere').words()[2], { text: 'here', from: 6, to: 10 });
});

test('a word with a hyphen is one word', () => {
  assert.equal(words('кто-то здесь'), 'кто-то|здесь');
});

test('a word with an apostrophe is one word', () => {
  assert.equal(words("don't"), "don't");
});

test('the letters of several alphabets make words', () => {
  assert.equal(words('ёж über λόγος שלום'), 'ёж|über|λόγος|שלום');
});

test('an address is not words', () => {
  assert.equal(words('see https://example.com/page now'), 'see|now');
});

test('a mailbox is not words', () => {
  assert.equal(words('to person@example.com today'), 'to|today');
});

test('a name of a file is not words', () => {
  assert.equal(words('open report.docx please'), 'open|please');
});

test('a word at the end of a sentence is a word', () => {
  assert.equal(words('The end.'), 'The|end');
});

test('words with dots after them are words', () => {
  assert.equal(words('wait... done'), 'wait|done');
});

test('a code with figures is not a word', () => {
  assert.equal(words('item x86a ready'), 'item|ready');
});

test('an abbreviation in capitals is not looked up', () => {
  assert.equal(words('ООО Ромашка'), 'Ромашка');
});

test('a letter alone is not looked up', () => {
  assert.equal(words('я и ты'), 'ты');
});

test('there are no words in a number', () => {
  assert.equal(words('12'), '');
});

test('a name with a capital inside is not looked up', () => {
  assert.equal(words('open GitHub now'), 'open|now');
});

test('a compound name is looked up', () => {
  assert.equal(words('еду в Нью-Йорк'), 'еду|Нью-Йорк');
});
