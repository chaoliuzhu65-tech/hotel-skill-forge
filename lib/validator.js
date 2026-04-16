/**
 * Skill 质量检查器
 * 统计占位符、信息缺口、完整度评分
 */
const fs = require('fs');
const path = require('path');

async function validateSkill(skillPath) {
  const skillFile = path.join(skillPath, 'SKILL.md');
  if (!fs.existsSync(skillFile)) {
    throw new Error(`未找到 SKILL.md at ${skillPath}`);
  }
  const content = fs.readFileSync(skillFile, 'utf-8');

  // 统计占位符
  const placeholderMatches = content.match(/\[待填充[^\]]*\]|\[占位符[^\]]*\]|\[信息缺口[^\]]*\]/g) || [];
  const internalMatches = content.match(/\[内部数据\]/g) || [];

  // 提取明确的信息缺口清单
  const gapSection = content.match(/\[信息缺口清单\][\s\S]*?(?=\n##|\n---|$)/);
  const gaps = gapSection
    ? [...gapSection[0].matchAll(/- \[ \]\s+(.+)/g)].map((m) => m[1].trim())
    : [];

  // 完整度估算（粗略）：非占位符段落占比
  const totalSections = (content.match(/^###?\s/gm) || []).length || 1;
  const filledEstimate = Math.max(0, 100 - placeholderMatches.length * 3 - internalMatches.length * 2);

  return {
    file: skillFile,
    placeholders: placeholderMatches.length,
    internalDataPending: internalMatches.length,
    totalSections,
    completeness: Math.min(100, filledEstimate),
    gaps,
  };
}

module.exports = { validateSkill };
