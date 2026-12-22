# CNYJ的选课

[打开网站](https://course.cnyj.top/) · [部署记录](https://github.com/CNYJ256/CourseComment/actions/workflows/deploy.yml) · [同步记录](https://github.com/CNYJ256/CourseComment/actions/workflows/sync-yourtj.yml)

本站提供同济大学课程评价与全国高校导师评价查询。首页可切换搜索范围，列表支持多关键词、院系筛选与分页。链接保留搜索条件和页码。

| 入口 | 数据来源 |
| --- | --- |
| [YourTJ 课程](https://course.cnyj.top/#/yourtj) | [YourTJ 论坛](https://f.yourtj.de/courses)，每周同步 |
| [YourTJ 旧站存档](https://course.cnyj.top/#/yourtj/archive) | 2026-08-09 的旧站备份 |
| [乌龙茶课程](https://course.cnyj.top/#/courses) | 乌龙茶社区备份 |
| [导师评价](https://course.cnyj.top/#/mentors) | 2024 年导师评价存档 |

新旧 YourTJ 的课程 ID 分属两套系统。旧链接 `#/yourtj/course/:id` 读取历史快照，新链接 `#/yourtj/forum/:id` 使用论坛 ID。旧站部分评价关联多门课程，存档列表的数量和评分按对应详情统计。两个版本不合并计数。

## 本地开发

使用 Node.js 24 和 npm。仓库带有可直接使用的静态数据，无需下载原始数据。

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

`npm run build:data` 仅用于从仓库外的原始备份重新生成乌龙茶和导师数据，常规构建无需运行。

## 按需加载

首页使用构建时的统计摘要，仅进入首页时预加载校园背景。宽度不超过 540px 的设备使用 `campus-mobile.webp`，裁切位置与 CSS 的 76% 对齐。替换插画时请同时更新两种尺寸。

- 切换页面时并行加载组件和数据，内存中最多缓存 16 个最近使用的 JSON 请求。默认浏览每页 24 条，每个分片覆盖 4 页。
- 开始输入关键词或筛选时才加载当前资料库按可信度排序的完整索引。仅关键词搜索需要 Fuse.js，默认由 Web Worker 执行。浏览器不支持 Worker 时使用主线程。最近一次关键词匹配结果可供翻页、筛选和从详情返回时复用。
- 详情按每 50 个 ID 一组读取。评价每次显示 10 条，滚动到附近时继续加载，也可点击按钮。评分、总数和排序始终基于全部评价。

源数据保留原路径，Vite 在开发和构建时生成排序后的索引和 `data/parts/` 分片。更新静态数据后请重启开发服务器或重新构建。

## 同步与部署

- 推送到 main 后，deploy.yml 运行测试、构建并发布到 GitHub Pages。也可以手动触发部署。
- sync-yourtj.yml 每周日北京时间 08:17 运行。若本月还没有成功完成全量同步，则本次执行全量，失败后下周重试。其余周执行增量。手动全量也计入当月。旧版快照的日期视为上次全量同步日期。
- 每次同步都分页读取完整课程列表，更新课程信息并移除已删除的课程。增量模式只为新增且有评价、评价数或均分变化、缓存缺失或损坏的课程下载评价。评价数归零时直接清空。仅修改正文、署名或点赞数等情况可能要等到全量同步才会反映。
- 手动运行时默认增量（`npm run sync:yourtj`），勾选 `full_sync` 强制全量（`npm run sync:yourtj -- --full`）。勾选 `check_only` 优先，只验证课程列表和一门课程的评价，不写入文件、不发布（`npm run sync:yourtj -- --check`）。
- 校验通过后仅提交 `public/data/yourtj/` 的变化，再调用部署工作流读取最新 main。增量同步无变化时保留原快照日期，跳过提交和部署。首次迁移会补充上次全量日期和用于比较的原始均分。
- 仅限获站方授权的维护者运行同步，其他部署应先取得许可。页面访问者只读取仓库静态文件。请求间隔至少 525 毫秒，遇到限流遵守 Retry-After。分页缺失、重复 ID、数量异常或校验失败时，保留上次成功快照。无需 API 密钥。
- 仅在本地续传同一次中断的任务时，可设置 `YOURTJ_RESUME_DIR` 指向该次任务独用的仓库外缓存目录。新一轮同步请使用全新目录或不设置该变量。

## 许可与来源

- 项目代码见 [LICENSE-CODE](LICENSE-CODE)，数据库见 [LICENSE-DATA](LICENSE-DATA)。
- 新站课评的作者署名、来源链接与许可显示在各条评价下。根据 [YourTJ 服务条款](https://f.yourtj.de/terms)，新站课评使用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)。本站转换了字段与排版，保留公开昵称或匿名标识。不得将新站课评用于商业目的。
- 标题使用 [缝合像素字体](https://github.com/TakWolf/fusion-pixel-font) 的标题字符子集，附带 [SIL OFL 1.1](public/fonts/OFL.txt) 及上游许可。首页校园插画为本项目生成。
