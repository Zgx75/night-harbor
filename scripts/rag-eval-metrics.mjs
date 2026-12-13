import { decisions } from './rag-eval-cases.mjs';

const ratio = (n, d) => d ? n / d : null;
export function precisionRecallF1(tp, fp, fn) {
  return { tp, fp, fn, precision: ratio(tp, tp + fp), recall: ratio(tp, tp + fn), f1: ratio(2 * tp, 2 * tp + fp + fn) };
}

export function scoreRetrieval(rows, k = 4) {
  const totals = { tp: 0, fp: 0, fn: 0, relevantQuestions: 0, hit: 0, first: 0, emptyQuestions: 0, emptyCorrect: 0 };
  for (const row of rows) {
    const gold = new Set(row.relevant), predicted = new Set(row.retrieved.slice(0, k));
    const tp = [...predicted].filter(id => gold.has(id)).length;
    totals.tp += tp;
    totals.fp += predicted.size - tp;
    totals.fn += gold.size - tp;
    if (gold.size) {
      totals.relevantQuestions++;
      totals.hit += Number(tp > 0);
      totals.first += Number(gold.has(row.retrieved[0]));
    } else {
      totals.emptyQuestions++;
      totals.emptyCorrect += Number(predicted.size === 0);
    }
  }
  const { tp, fp, fn, relevantQuestions, hit, first, emptyQuestions, emptyCorrect } = totals;
  return { k, questions: rows.length, relevantQuestions, emptyQuestions,
    micro: precisionRecallF1(tp, fp, fn), hitAtK: ratio(hit, relevantQuestions),
    top1Accuracy: ratio(first, relevantQuestions), noSourceAccuracy: ratio(emptyCorrect, emptyQuestions) };
}

export function scoreDecisions(rows) {
  const confusion = Object.fromEntries(decisions.map(gold => [gold, Object.fromEntries(decisions.map(predicted => [predicted, 0]))]));
  for (const { expected, observed } of rows) {
    if (!decisions.includes(expected) || !decisions.includes(observed)) throw new Error('回答分類標記無效。');
    confusion[expected][observed]++;
  }
  const classes = Object.fromEntries(decisions.map(label => {
    const tp = confusion[label][label];
    const fp = decisions.filter(other => other !== label).reduce((n, other) => n + confusion[other][label], 0);
    const fn = decisions.filter(other => other !== label).reduce((n, other) => n + confusion[label][other], 0);
    return [label, { ...precisionRecallF1(tp, fp, fn), support: tp + fn }];
  }));
  const f1s = Object.values(classes).map(c => c.f1).filter(f1 => f1 !== null);
  return { accuracy: ratio(decisions.reduce((n, label) => n + confusion[label][label], 0), rows.length),
    macroF1: ratio(f1s.reduce((a, b) => a + b, 0), f1s.length), classes, confusion };
}

export function scoreAnswers({ pairs, reviewRows, plannedPairs }) {
  if (!Array.isArray(reviewRows)) throw new Error('評分檔缺少 rows。');
  const expectedIds = pairs.flatMap(pair => [pair.withEvidence, pair.withoutEvidence]);
  if (new Set(expectedIds).size !== expectedIds.length) throw new Error('對照表有重複 ID。');
  const grades = new Map(reviewRows.map(row => [row.id, row.grade]));
  if (grades.size !== reviewRows.length || grades.size !== expectedIds.length || expectedIds.some(id => !grades.has(id))) throw new Error('評分檔的回答 ID 不完整或有重複。');
  const group = { withEvidence: [], withoutEvidence: [] };
  const paired = { withEvidenceWins: 0, withoutEvidenceWins: 0, bothPass: 0, bothFail: 0 };
  for (const pair of pairs) {
    for (const condition of Object.keys(group)) {
      const id = pair[condition], grade = grades.get(id);
      if (!grade || typeof grade.correct !== 'boolean' || !decisions.includes(grade.decision)
        || (pair.citationEligible ? typeof grade.citationSupported !== 'boolean' : grade.citationSupported !== null)) {
        throw new Error(`評分 ${id} 尚未填完或格式不符。`);
      }
      group[condition].push({ expected: pair.decision, observed: grade.decision, correct: grade.correct,
        category: pair.category, citationSupported: grade.citationSupported });
    }
    const withPass = grades.get(pair.withEvidence).correct, withoutPass = grades.get(pair.withoutEvidence).correct;
    if (withPass && withoutPass) paired.bothPass++;
    else if (withPass) paired.withEvidenceWins++;
    else if (withoutPass) paired.withoutEvidenceWins++;
    else paired.bothFail++;
  }
  const conditions = Object.fromEntries(Object.entries(group).map(([condition, rows]) => {
    const citations = rows.filter(row => row.citationSupported !== null);
    const category = Object.fromEntries([...new Set(rows.map(row => row.category))].map(name => {
      const included = rows.filter(row => row.category === name);
      return [name, { count: included.length, accuracy: ratio(included.filter(row => row.correct).length, included.length) }];
    }));
    return [condition, { answerAccuracy: ratio(rows.filter(row => row.correct).length, rows.length),
      citationSupportRate: ratio(citations.filter(row => row.citationSupported).length, citations.length),
      citationQuestions: citations.length, decision: scoreDecisions(rows), category }];
  }));
  return { plannedPairs, scoredPairs: pairs.length, unscoredPairs: plannedPairs - pairs.length, conditions, paired };
}
