/**
 * 品牌识别器（辅助性）
 *
 * 主流程依赖用户声明（interactive prompt 里问「是否德胧旗下」），
 * 此模块仅作为**备选建议**，帮用户判断自己是不是记错了品牌归属。
 *
 * 例如用户选了「否」，但酒店名称包含「开元」，工具会提示：
 *   「检测到名称含『开元』，可能是德胧旗下品牌。是否切换到德胧模式？」
 */

const fs = require('fs');
const path = require('path');

const REGISTRY_PATH = path.join(__dirname, '..', 'config', 'brand-registry.json');

function loadRegistry() {
  if (!fs.existsSync(REGISTRY_PATH)) return { groups: [] };
  return JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf-8'));
}

/**
 * 给定酒店名称，返回可能的品牌归属
 * @returns { group: string, confidence: 'high'|'medium'|'low' } | null
 */
function suggestBrand(hotelName) {
  const registry = loadRegistry();
  const name = hotelName || '';

  for (const group of registry.groups) {
    for (const keyword of group.keywords || []) {
      if (name.includes(keyword)) {
        return {
          group: group.name,
          groupId: group.id,
          confidence: keyword.length >= 3 ? 'high' : 'medium',
          matchedKeyword: keyword,
        };
      }
    }
  }
  return null;
}

/**
 * 检查用户声明与建议是否冲突
 */
function checkConsistency(userDeclaredDelonix, hotelName) {
  const suggestion = suggestBrand(hotelName);
  if (!suggestion) return { consistent: true };

  const isDelonixBrand = suggestion.groupId === 'delonix';
  if (userDeclaredDelonix !== isDelonixBrand) {
    return {
      consistent: false,
      warning: `名称「${hotelName}」匹配到「${suggestion.group}」(关键词:${suggestion.matchedKeyword})，` +
        `但你声明${userDeclaredDelonix ? '是' : '不是'}德胧旗下。请确认。`,
      suggestion,
    };
  }
  return { consistent: true, suggestion };
}

module.exports = { suggestBrand, checkConsistency, loadRegistry };
