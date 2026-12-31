<template>
  <div class="article-search">
    <div class="search-tools" role="search" aria-label="文章筛选">
      <el-input v-model="search" clearable prefix-icon="el-icon-search" maxlength="160"
                :placeholder="includeBody ? '搜索文章、摘要和正文' : '搜索标题、作者、标签或分类'"
                aria-label="文章关键词" />
      <el-select v-model="category" clearable filterable placeholder="全部分类" aria-label="按分类筛选">
        <el-option v-for="name in categories" :key="name" :label="name" :value="name" />
      </el-select>
      <el-select v-model="author" clearable filterable placeholder="全部作者" aria-label="按作者筛选">
        <el-option v-for="name in authors" :key="name" :label="name" :value="name" />
      </el-select>
    </div>
    <div class="search-summary">
      <el-checkbox v-model="includeBody">同时搜索摘要和正文</el-checkbox>
      <el-button type="text" :disabled="!search && !category && !author && !includeBody"
                 @click="resetFilters">清空筛选</el-button>
      <span class="result-count" role="status" v-if="!loading && !loadError">
        找到 {{ filteredArticles.length }} / {{ articles.length }} 篇
      </span>
    </div>

    <p v-if="loading" role="status">正在加载文章…</p>
    <p v-else-if="loadError" role="alert">
      文章列表加载失败。<el-button type="text" @click="loadArticles">重试</el-button>
    </p>
    <template v-else>
      <el-table :data="pageArticles" :empty-text="emptyText" class="article-table">
        <el-table-column label="标题" min-width="180">
          <template slot-scope="{ row }">
            <button type="button" class="read-title" @click="openArticle(row)">
              {{ row.title || '无标题' }}
            </button>
          </template>
        </el-table-column>
        <el-table-column label="作者" prop="author" min-width="90" />
        <el-table-column label="分类" prop="category" min-width="90" />
        <el-table-column label="标签" prop="tags" min-width="100" />
      </el-table>
      <div class="article-cards">
        <p v-if="!pageArticles.length">{{ emptyText }}</p>
        <article v-for="(row, index) in pageArticles" :key="index">
          <button type="button" class="read-title" @click="openArticle(row)">{{ row.title || '无标题' }}</button>
          <div class="metadata">{{ row.author }} · {{ row.category }} {{ row.tags }}</div>
        </article>
      </div>
      <nav class="page-controls" v-if="pageCount > 1" aria-label="文章结果分页">
        <el-button size="small" :disabled="page === 1" @click="page--">上一页</el-button>
        <span>{{ page }} / {{ pageCount }}</span>
        <el-button size="small" :disabled="page === pageCount" @click="page++">下一页</el-button>
      </nav>
    </template>

    <el-dialog :visible.sync="readerOpen" append-to-body width="min(760px, 94vw)"
               top="6vh" custom-class="search-reader" title="阅读文章">
      <article v-if="activeArticle" :key="activeIndex" class="reader-text" tabindex="0">
        <h2>{{ activeArticle.title || '无标题' }}</h2>
        <p class="metadata">{{ activeArticle.author }} · {{ activeArticle.category }} {{ activeArticle.tags }}</p>
        <p class="abstract" v-if="activeArticle.tabloid">
          <template v-for="(part, index) in highlight(activeArticle.tabloid)">
            <mark v-if="part.hit" :key="index">{{ part.text }}</mark><span v-else :key="index">{{ part.text }}</span>
          </template>
        </p>
        <div class="body-text">
          <template v-for="(part, index) in highlight(activeArticle.content)">
            <mark v-if="part.hit" :key="index">{{ part.text }}</mark><span v-else :key="index">{{ part.text }}</span>
          </template>
          <span v-if="!activeArticle.content">暂无正文</span>
        </div>
      </article>
      <div slot="footer" class="page-controls">
        <el-button size="small" :disabled="activeIndex <= 0" @click="stepArticle(-1)">上一篇</el-button>
        <span role="status">{{ activeIndex + 1 }} / {{ filteredArticles.length }}</span>
        <el-button size="small" :disabled="activeIndex + 1 >= filteredArticles.length"
                   @click="stepArticle(1)">下一篇</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import axios from "axios";

function label(value) {
  return String(value == null ? "" : value).trim();
}

function choices(articles, field) {
  const values = articles.map(article => label(article[field])).filter(Boolean);
  return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b, "zh-CN"));
}

export default {
  name: "ArticleSearch",
  data() {
    return {
      articles: [], search: "", category: "", author: "", includeBody: false,
      page: 1, pageSize: 10, readerOpen: false, activeIndex: -1,
      loading: false, loadError: false
    };
  },
  computed: {
    categories() {
      return choices(this.articles, "category");
    },
    authors() {
      return choices(this.articles, "author");
    },
    filteredArticles() {
      const keyword = this.search.trim().toLowerCase();
      return this.articles.filter(article => {
        if (this.category && label(article.category) !== this.category) return false;
        if (this.author && label(article.author) !== this.author) return false;
        if (!keyword) return true;
        const fields = [article.title, article.author, article.tags, article.category];
        if (this.includeBody) fields.push(article.tabloid, article.content);
        return fields.some(value => label(value).toLowerCase().includes(keyword));
      });
    },
    pageCount() {
      return Math.ceil(this.filteredArticles.length / this.pageSize);
    },
    pageArticles() {
      const first = (this.page - 1) * this.pageSize;
      return this.filteredArticles.slice(first, first + this.pageSize);
    },
    activeArticle() {
      return this.readerOpen ? this.filteredArticles[this.activeIndex] : null;
    },
    emptyText() {
      return this.articles.length ? "没有符合条件的文章，请调整筛选" : "暂无文章";
    }
  },
  watch: {
    filteredArticles: "resetPage"
  },
  methods: {
    resetPage() {
      this.page = 1;
      this.activeIndex = -1;
      this.readerOpen = false;
    },
    resetFilters() {
      this.search = "";
      this.category = "";
      this.author = "";
      this.includeBody = false;
      this.resetPage();
    },
    openArticle(row) {
      const index = this.filteredArticles.indexOf(row);
      if (index < 0) return;
      this.activeIndex = index;
      this.readerOpen = true;
    },
    stepArticle(delta) {
      const next = this.activeIndex + delta;
      if (next < 0 || next >= this.filteredArticles.length) return;
      this.activeIndex = next;
      this.page = Math.floor(next / this.pageSize) + 1;
    },
    highlight(value) {
      // 只渲染纯文本片段。即使正文含 HTML，也不会执行或请求其中的资源。
      const text = String(value == null ? "" : value);
      const keyword = this.search.trim();
      if (!text || !keyword) return text ? [{ text, hit: false }] : [];
      const pattern = new RegExp(keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
      const parts = [];
      let start = 0;
      // 限制极短关键词生成的节点数，剩余正文保留原文。
      for (let count = 0; count < 200; count++) {
        const match = pattern.exec(text);
        if (!match) break;
        if (match.index > start) parts.push({ text: text.slice(start, match.index), hit: false });
        parts.push({ text: match[0], hit: true });
        start = pattern.lastIndex;
      }
      if (start < text.length) parts.push({ text: text.slice(start), hit: false });
      return parts;
    },
    async loadArticles() {
      if (this.loading) return;
      this.loading = true;
      this.loadError = false;
      try {
        const { data } = await axios.get("api/findAllArticles");
        if (!data || !Array.isArray(data.articles)) throw new Error("Invalid article list");
        this.articles = data.articles.filter(row => row && typeof row === "object");
      } catch {
        this.loadError = true;
      } finally {
        this.loading = false;
      }
    }
  },
  created() {
    this.loadArticles();
  }
};
</script>

<style scoped>
.search-tools, .search-summary, .page-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.search-tools > .el-input { flex: 2 1 260px; }
.search-tools > .el-select { flex: 1 1 160px; }
.search-summary { margin: 8px 0; }
.result-count, .metadata, .page-controls {
  color: #606266;
  font-size: 14px;
}
.result-count { margin-left: auto; }
.page-controls { justify-content: center; padding-top: 12px; }
.read-title {
  color: #155e9f;
  border: none;
  background: none;
  font: inherit;
  text-align: left;
  cursor: pointer;
  padding: 6px 0;
  overflow-wrap: anywhere;
}
.read-title:hover { text-decoration: underline; }
.reader-text {
  max-height: 56vh;
  overflow: auto;
  padding: 0 12px;
  overflow-wrap: anywhere;
  line-height: 1.85;
  font-size: 16px;
  color: #283548;
}
.reader-text h2 { margin: 0; font-size: 22px; }
.abstract { border-left: 3px solid #4693d8; background: #f1f7fc; padding: 8px 14px; }
.body-text { white-space: pre-wrap; }
.reader-text mark { background-color: #ffe4a3; color: #422300; }
.article-cards { display: none; }
@media (max-width: 720px) {
  .article-table { display: none; }
  .article-cards { display: block; overflow-wrap: anywhere; }
  .article-cards article { padding: 10px 0; border-top: 1px solid #e6ecf2; }
  .result-count { margin-left: 0; }
  .search-tools > * { min-width: 0; }
  .page-controls { gap: 6px; }
  .reader-text { padding: 0; }
}
</style>
