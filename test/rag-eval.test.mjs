import assert from 'node:assert/strict';
import test from 'node:test';
import { scoreAnswers, scoreDecisions, scoreRetrieval } from '../scripts/rag-eval-metrics.mjs';

test('retrieval F1 counts missed evidence and false positives on questions without a source', () => {
  const result = scoreRetrieval([
    { relevant: ['K1', 'K2'], retrieved: ['K9', 'K1', 'K3', 'K4', 'K2'] },
    { relevant: [], retrieved: ['K5'] },
    { relevant: [], retrieved: [] }
  ]);
  assert.deepEqual(result.micro, { tp: 1, fp: 4, fn: 1, precision: 1 / 5, recall: 1 / 2, f1: 2 / 7 });
  assert.equal(result.hitAtK, 1);
  assert.equal(result.top1Accuracy, 0);
  assert.equal(result.noSourceAccuracy, 1 / 2);
});

test('Macro F1 averages the per-class decisions instead of weighting by class size', () => {
  const result = scoreDecisions([
    { expected: 'answer', observed: 'answer' },
    { expected: 'answer', observed: 'qualify' },
    { expected: 'qualify', observed: 'qualify' },
    { expected: 'abstain', observed: 'abstain' }
  ]);
  assert.equal(result.accuracy, 3 / 4);
  assert.equal(result.macroF1, (2 / 3 + 2 / 3 + 1) / 3);
  assert.equal(result.confusion.answer.qualify, 1);
});

test('paired scoring uses opaque answer IDs and rejects ungraded paired answers', () => {
  const pairs = [{ withEvidence: 'alpha', withoutEvidence: 'beta', category: 'scope', decision: 'abstain', citationEligible: false }];
  const reviewRows = [
    { id: 'beta', grade: { correct: false, decision: 'answer', citationSupported: null } },
    { id: 'alpha', grade: { correct: true, decision: 'abstain', citationSupported: null } }
  ];
  const world = { pairs, reviewRows, plannedPairs: 2 };
  const scores = scoreAnswers(world);
  assert.equal(scores.unscoredPairs, 1);
  assert.equal(scores.conditions.withEvidence.answerAccuracy, 1);
  assert.equal(scores.conditions.withoutEvidence.answerAccuracy, 0);
  assert.equal(scores.conditions.withEvidence.citationSupportRate, null);
  assert.equal(scores.paired.withEvidenceWins, 1);
  assert.throws(() => scoreAnswers({ ...world, reviewRows: [{ ...reviewRows[0], grade: null }, reviewRows[1]] }), /尚未填完/);
});
