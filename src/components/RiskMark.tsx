import React from 'react';

const LEVELS = {
  High: {text: 'Hohes Risiko', look: 'mark-high'},
  Medium: {text: 'Mittleres Risiko', look: 'mark-medium'},
  Low: {text: 'Geringes Risiko', look: ''},
};

export default function RiskMark({level}: {level: keyof typeof LEVELS}) {
  return <span className={`mark ${LEVELS[level].look}`}>{LEVELS[level].text}</span>;
}
