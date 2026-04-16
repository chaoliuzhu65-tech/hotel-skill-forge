# 与龙虾多智能体系统集成

> 本文档说明如何把 `hotel-skill-forge` 嵌入到德胧龙虾（Lobster）多智能体系统，实现 **"对话触发 → 自动生成 Skill → 自动挂载"** 的闭环。

---

## 一、调用链路总览

```
飞书群里有人说：
「帮我给上海某某酒店建个 Skill」
    ↓
ArkClaw / WorkBuddy 识别意图
    ↓
调用 hotel-skill-forge CLI（子进程）
    ↓
生成 Skill 文件（SKILL.md + FILLING-GUIDE.md + meta）
    ↓
推送到飞书 Wiki 对应空间
    ↓
（可选）同步精简版到 GitHub 公开仓库
    ↓
返回飞书群：「已为 XX 酒店生成 Skill 骨架，完整度 35%，待补充清单附上」
```

---

## 二、作为子进程调用（最简方案）

任何龙虾成员（ArkClaw / WorkBuddy / AutoClaw）在 Node.js 环境下都可以直接 `child_process.exec`：

```javascript
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

/**
 * 龙虾调用入口：根据对话意图生成一个新酒店 Skill
 */
async function lobsterGenerateHotelSkill(intentPayload) {
  // 1. 意图解析后拼出标准配置
  const config = {
    nameZh: intentPayload.hotelName,
    slug: intentPayload.slug || intentPayload.hotelName.replace(/[^\w\u4e00-\u9fa5]/g, '').toLowerCase(),
    isDelonix: intentPayload.isDelonix ?? true,  // 龙虾默认假定是德胧，除非对话里明确否认
    brandName: intentPayload.brand || '[待确认]',
    bookingFunnel: intentPayload.isDelonix === false
      ? intentPayload.externalFunnel    // 非德胧：对话里必须问清楚
      : {
          primary: '百达屋App',
          primaryUrl: 'https://www.betterwood.com',
          secondary: '百达屋会员小程序',
          cta: '推荐客人通过百达屋App完成订房'
        },
    city: intentPayload.city || '',
    starLevel: intentPayload.star || '5',
    sellingPoints: intentPayload.sellingPoints || [],
    targetAudience: intentPayload.targetAudience || [],
    generatedAt: new Date().toISOString()
  };

  // 2. 写临时配置文件
  const tmpConfigPath = `/tmp/forge-input-${Date.now()}.json`;
  fs.writeFileSync(tmpConfigPath, JSON.stringify(config, null, 2));

  // 3. 调用 forge
  const forgePath = '/path/to/hotel-skill-forge/bin/forge.js';
  try {
    const output = execSync(
      `node ${forgePath} create --config ${tmpConfigPath}`,
      { encoding: 'utf-8', cwd: '/path/to/output-dir' }
    );
    return {
      success: true,
      log: output,
      skillDir: path.join('/path/to/output-dir', config.slug)
    };
  } finally {
    fs.unlinkSync(tmpConfigPath);
  }
}
```

---

## 三、对话意图识别范本

在龙虾的路由层（`feishu-claude-bridge.js`）加一条识别规则：

```javascript
// 在现有四级路由（Doubao-lite / Kimi / Doubao-pro / Claude）之外
// 增加 "skill-forge" 这条专用工具路由
const toolPatterns = [
  {
    name: 'hotel-skill-forge',
    keywords: ['建 skill', '建skill', '做个skill', '新酒店skill', '酒店知识库', 'hotel skill'],
    handler: async (msg) => {
      // 交给 L3 (Doubao-pro) 先做意图提取，再调 forge
      const extracted = await doubaoProExtract(msg, {
        schema: {
          hotelName: 'string',
          isDelonix: 'boolean',
          brand: 'string?',
          city: 'string?'
        }
      });
      return lobsterGenerateHotelSkill(extracted);
    }
  }
];
```

---

## 四、生成后的自动挂载

生成完的 Skill 目录有三条去向：

### 4.1 本地知识库挂载（让龙虾成员可用）

```javascript
// 假设你的 Claude Skill 挂载点是 /mnt/skills/delonix-hotels/
const { skillDir, slug } = result;
execSync(`cp -r ${skillDir} /mnt/skills/delonix-hotels/${slug}`);
// 龙虾下次对话就能 view 这个 SKILL.md 并据此回答
```

### 4.2 飞书 Wiki 同步（给人看）

复用你已有的 `feishu-token-manager` 调 Wiki 创建接口。`forge.js publish` 命令已经预留了这个钩子（`lib/repo-publisher.js` 的 `publishFeishuWiki` 函数），当前是 mock 实现，接入时替换为：

```javascript
async function publishFeishuWiki(skillDir, target) {
  const skillMd = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf-8');
  const feishu = require('your-feishu-token-manager');

  const token = await feishu.getTenantAccessToken();
  const node = await feishu.createWikiNode({
    spaceId: target.spaceId,
    parentNodeId: target.parentNodeId,
    title: extractTitle(skillMd),
    content: skillMd,
    token
  });
  return { message: `Feishu wiki node created: ${node.url}` };
}
```

### 4.3 GitHub 公开版推送（行业影响力）

`publish` 命令会自动走 `redactInternalContent()` 删减内部信息。你需要：

1. 在仓库服务器上配一个部署 SSH key
2. 编辑 `config/repo-targets.json` 的 `github` 条目，填真实仓库 URL
3. 调用 `node bin/forge.js publish ./skill-dir --targets github`

---

## 五、龙虾对话示例（目标状态）

```
Reneeso @群里说：
> @AutoClaw 帮我给上海瑞悦开元名都建一个 skill

AutoClaw:
> 收到。识别到:
>   - 酒店名: 上海瑞悦开元名都
>   - 品牌: 开元名都（德胧）
>   - 出口锁定: 百达屋App
> 
> 已生成 SKILL.md 骨架，完整度 32%（7 项信息待补充）。
> 飞书 Wiki 链接: https://delonix.feishu.cn/wiki/XXXX
> 待补充清单:
>   1. 客房数
>   2. 餐厅清单
>   3. 会议室规格
>   4. 最近促销政策
>   ...
>
> 是否现在让我从 OTA 采集公开信息补完前三项？
```

---

## 六、和 DeerFlow 2.0 的关系

DeerFlow 2.0 可以作为**信息采集阶段**的研究 agent 嵌入到这条链路：

```
意图识别 → DeerFlow 2.0 从外网采集 → 结构化输出喂给 forge → 生成 Skill
```

但**不要**让 DeerFlow 2.0 直接写 SKILL.md——它的自由度太高会绕开出口锁定逻辑，风险是 AI 会在话术里写出「可以在携程预订」这种商业逻辑灾难。

原则：**出口逻辑必须由 forge 模板硬性注入，不交给 LLM 自由发挥。**

---

## 七、权限与推送凭证

| 凭证 | 作用 | 存储位置建议 |
|------|------|-------------|
| 飞书 `app_id` + `app_secret` | Wiki 创建权限 | 复用现有 feishu-token-manager |
| GitHub 部署 SSH key | 推送公开仓库 | 服务器 `~/.ssh/hotel_skill_forge_deploy` |
| GitLab 企业 token | 推送内部镜像 | Vault / K8s Secret |

**不要把这些凭证提交到任何仓库**（包括内部 GitLab），全部走环境变量或密钥管理系统。

---

## 八、下一步可扩展

- **自动质量检查**：生成完后触发 Claude Sonnet（L4）做一次 `validate`，把未填项列成任务推到飞书待办
- **变更通知**：当 Skill 内容被修改，推消息给维护人
- **跨 Skill 检索**：所有酒店 Skill 索引化，让龙虾能跨酒店问答（"50 家店里哪几家有温泉？"）
- **接入神灯 AI**：百达屋 App 内的神灯直接读取 Skill 回答宾客咨询

---

*本文档归属 hotel-skill-forge 项目，同步更新于 docs/integration-with-lobster.md*
