const fields = ['startDate', 'endDate', 'quoteCount', 'beforeMinutes', 'afterMinutes', 'includesReview'];

function validDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const validMinutes = n => Number.isFinite(n) && n > 0 && n < Number.MAX_SAFE_INTEGER &&
  /^\d+(\.\d{1,2})?$/.test(String(n));

export function renderQuoteMeasurement(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).length !== fields.length || !fields.every(key => Object.hasOwn(data, key))) {
    throw new Error('quote-measurement.json의 여섯 항목을 확인하세요.');
  }
  if (fields.every(key => data[key] === null)) return '';
  const { startDate, endDate, quoteCount, beforeMinutes, afterMinutes, includesReview } = data;
  if (!validDate(startDate) || !validDate(endDate) || startDate > endDate) {
    throw new Error('실측 시작일과 종료일을 YYYY-MM-DD 형식과 날짜 순서에 맞춰 입력하세요.');
  }
  if (!Number.isSafeInteger(quoteCount) || quoteCount < 1) {
    throw new Error('동일한 조건에서 비교한 견적 건수를 양의 정수로 입력하세요.');
  }
  if (!validMinutes(beforeMinutes) || !validMinutes(afterMinutes)) {
    throw new Error('수작업과 자동화의 평균 소요 시간을 각각 양수로 입력하세요. 분 단위로 소수 둘째 자리까지 허용합니다.');
  }
  if (typeof includesReview !== 'boolean') {
    throw new Error('담당자 검토 포함 여부를 true 또는 false로 입력하세요.');
  }

  const period = startDate === endDate ? startDate : startDate + ' ~ ' + endDate;
  const review = includesReview ? '담당자 검토 포함' : '담당자 검토 제외';
  return '현장 실측 · 견적 1건 평균 ' + beforeMinutes + '분 → ' + afterMinutes + '분 · ' +
    quoteCount + '건 비교 · ' + period + ' · ' + review;
}
