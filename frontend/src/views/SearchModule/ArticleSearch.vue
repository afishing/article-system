<template>

  <div>
    <el-table
        :data="filteredArticles"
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


      <el-table-column
          align="right">
        <template slot="header">
          <input type="text" v-model="search" placeholder="请输入关键词">
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script>
import axios from "axios";

export default {
  name:'ArticleSearch',
  data() {
    return {
      articles: [],
      search: ''
    }
  },
  computed: {
    filteredArticles() {
      const keyword = this.search.trim().toLowerCase();
      if (!keyword) return this.articles;
      return this.articles.filter(article =>
        [article.title, article.author, article.tags, article.category]
          .some(value => String(value || "").toLowerCase().includes(keyword)));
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

</style>
