<template>
<div>
  <el-table
      :data="filteredUsers"
      style="width: 100%">
    <el-table-column
        label="账号"
        prop="username">
    </el-table-column>
    <el-table-column
        label="昵称"
        prop="nickName">
    </el-table-column>
    <el-table-column
        label="性别"
        prop="sex">
    </el-table-column>
    <el-table-column
        label="个人简介"
        prop="selfTabloid">
    </el-table-column>
    <el-table-column
        label="地区"
        prop="area">
    </el-table-column>
    <el-table-column>
      <template slot-scope="scope">
        <el-button type="danger" :loading="pendingIds.includes(scope.row.id)"
                   @click="collectUser(scope.row)">关注</el-button>
      </template>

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
  name: "UserSearch",
  data(){
    return{
      admins: [],
      pendingIds: [],
      search:'',
    }
  },
  computed: {
    filteredUsers() {
      const keyword = this.search.trim().toLowerCase();
      if (!keyword) return this.admins;
      return this.admins.filter(user => [user.username, user.nickName]
          .some(value => String(value || "").toLowerCase().includes(keyword)));
    }
  },
  async created() {
    try {
      const { data } = await axios.get("api/queryAllUsersServlet");
      this.admins = Array.isArray(data.users) ? data.users : [];
    } catch {
      this.$message.error("用户列表加载失败，请稍后重试");
    }
  },
  methods:{
    async collectUser(row) {
      const { isLogin, user } = this.$store.state;
      if (!isLogin || !user || !user.id) {
        this.$message.error("用户尚未登录");
        return;
      }

      const collectUserId = row.id;
      if (!collectUserId || this.pendingIds.includes(collectUserId)) return;
      this.pendingIds.push(collectUserId);
      try {
        const { data } = await axios.get("api/userCollect", {
          params: { userId: user.id, collectUserId }
        });
        if (data === true || data === "true") {
          this.$message.success("关注成功");
        } else {
          this.$message.error("关注失败");
        }
      } catch {
        this.$message.error("关注失败，请稍后重试");
      } finally {
        this.pendingIds = this.pendingIds.filter(id => id !== collectUserId);
      }
    }

  }
}
</script>

<style scoped>

</style>
