import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateAnalysisInput } from '../.test-build/validateAnalysisInput.mjs';

const files = {
  'application/pdf': Buffer.from('%PDF-1.7\nfixture').toString('base64'),
  'image/png': Buffer.from([137,80,78,71,13,10,26,10,0]).toString('base64'),
  'image/jpeg': Buffer.from([255,216,255,224,0]).toString('base64'),
  'image/webp': Buffer.from('RIFF\x10\x00\x00\x00WEBPVP8 fixture').toString('base64'),
};

test('document text and supported file payloads pass validation', () => {
  assert.equal(validateAnalysisInput({ documentText: 'Angebot für Bauarbeiten' }), null);
  for (const mimeType of ['application/pdf', 'image/png', 'image/jpeg', 'image/webp']) {
    assert.equal(validateAnalysisInput({ fileData: { base64: files[mimeType], mimeType } }), null);
  }
});
test('malformed input and blank documents are rejected', () => {
  for (const body of [null, [], {}, { documentText: {} }, { documentText: '  ' },
    { documentText: 'test', companyType: [] }, { fileData: 'test' }]) {
    assert.equal(typeof validateAnalysisInput(body), 'string');
  }
});
test('bad encoding, unsupported files and oversized text are rejected', () => {
  for (const body of [{ fileData: { base64: '???' } }, { fileData: { base64: '' } },
    { fileData: { base64: 'dGVzdA==', mimeType: 'text/html' } }, { documentText: 'x'.repeat(200001) }]) {
    assert.equal(typeof validateAnalysisInput(body), 'string');
  }
});
test('browser data URLs remain compatible', () => {
  for (const [mimeType, base64] of Object.entries(files)) {
    assert.equal(validateAnalysisInput({ fileData: { base64: `data:${mimeType};base64,${base64}`, mimeType } }), null);
  }
});

test('declared MIME must match the signature, even when text is also provided', () => {
  for (const [mimeType, base64] of Object.entries(files)) {
    for (const other of Object.keys(files).filter(value => value !== mimeType)) {
      assert.equal(typeof validateAnalysisInput({ documentText: 'Valid text', fileData: {base64, mimeType: other} }), 'string');
    }
  }
  assert.equal(typeof validateAnalysisInput({ fileData: {base64: Buffer.from('<script>test</script>').toString('base64')} }), 'string');
  assert.equal(validateAnalysisInput({fileData: {base64: files['application/pdf']}}), null);
});

test('conflicting or malformed data URL envelopes are rejected', () => {
  const pdf = files['application/pdf'];
  for (const prefix of ['data:image/png;base64,', 'garbage;base64,', 'data:application/pdf;other;base64,', 'data:application/pdf,', 'data:application/pdf;base64,data:application/pdf;base64,']) {
    assert.equal(typeof validateAnalysisInput({fileData:{base64: prefix + pdf, mimeType:'application/pdf'}}), 'string');
  }
});

test('short signatures and noncanonical base64 do not pass', () => {
  for (const [mimeType, bytes] of [['application/pdf','%PDF'],['image/png','PNG'],['image/jpeg','\xff\xd8'],['image/webp','RIFFxxxxWEB']]) {
    assert.equal(typeof validateAnalysisInput({fileData:{base64:Buffer.from(bytes,'latin1').toString('base64'),mimeType}}), 'string');
  }
  // Same decoded bytes as /9j/4AA= but with invalid nonzero padding bits.
  assert.equal(typeof validateAnalysisInput({fileData:{base64:'/9j/4AB=',mimeType:'image/jpeg'}}), 'string');
});
