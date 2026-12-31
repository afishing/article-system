<template>

  <div>
    <div class="search-tools" role="search" aria-label="文章筛选">
      <el-input v-model="search" clearable prefix-icon="el-icon-search"
                placeholder="搜索标题、作者、标签或分类" aria-label="文章关键词" />
      <el-select v-model="category" clearable filterable placeholder="全部分类" aria-label="按分类筛选">
        <el-option v-for="name in categories" :key="name" :label="name" :value="name" />
      </el-select>
      <el-select v-model="author" clearable filterable placeholder="全部作者" aria-label="按作者筛选">
        <el-option v-for="name in authors" :key="name" :label="name" :value="name" />
      </el-select>
      <el-button :disabled="!search && !category && !author" @click="resetFilters">清空筛选</el-button>
      <span class="result-count" role="status">找到 {{ filteredArticles.length }} / {{ articles.length }} 篇</span>
    </div>
    <el-table
        :data="filteredArticles"
        :empty-text="articles.length ? '没有符合条件的文章，请调整筛选' : '暂无文章'"
        style="width: 100%">
      <el-table-column
          label="标题"
          prop="title">
      </el-table-column>
      <el-table-column
          label="作者"
          prop="author">
      </el-table-column>
      <el-table-column
          label="分类"
          prop="category">
      </el-table-column>
      <el-table-column
          label="标签"
          prop="tags">
      </el-table-column>


    </el-table>
  </div>
</template>

<script>
import axios from "axios";

function label(value) {
  return String(value || "").trim();
}

function choices(articles, field) {
  const values = articles.map(article => label(article[field])).filter(Boolean);
  return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b, "zh-CN"));
}

export default {
  name:'ArticleSearch',
  data() {
    return {
      articles: [],
      search: '',
      category: '',
      author: ''
    }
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
        return !keyword || [article.title, article.author, article.tags, article.category]
          .some(value => label(value).toLowerCase().includes(keyword));
      });
    }
  },
  methods: {
    resetFilters() {
      this.search = '';
      this.category = '';
      this.author = '';
    }
  },
  async created() {
    try {
      const { data } = await axios.get("api/findAllArticles");
      this.articles = Array.isArray(data.articles) ? data.articles : [];
    } catch {
      this.$message.error("文章列表加载失败，请稍后重试");
    }
  },
}
</script>

<style scoped>
.search-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}
.search-tools > .el-input { flex: 2 1 260px; }
.search-tools > .el-select { flex: 1 1 160px; }
.result-count {
  white-space: nowrap;
  color: #606266;
  font-size: 14px;
}
</style>
