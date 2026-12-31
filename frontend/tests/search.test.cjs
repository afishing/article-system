const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const test = require('node:test')

function setup(name, axios) {
  const vue = fs.readFileSync(__dirname + '/../src/views/SearchModule/' + name + '.vue', 'utf8')
  const script = vue.split('<script>')[1].split('</script>')[0]
  const component = vm.runInNewContext(script.replace(/^import .+$/gm, '').replace('export default', 'const options =') + '\noptions', { axios })
  const state = Object.assign(component.data(), component.methods)
  const messages = []
  state.$store = { state: { isLogin: true, user: { id: 8 } } }
  state.$message = { success: m => messages.push('success'), error: m => messages.push('error') }
  for (const [k,v] of Object.entries(component.computed || {})) Object.defineProperty(state, k,{ get:v })
  const show = () => vm.runInNewContext(vue.match(/:data="([^"]+)"/)[1], state)
  const click = index => vm.runInNewContext(vue.match(/@click="([^"]+)"/)[1], { ...state, collectUser:state.collectUser.bind(state), scope: { row:show()[index], $index:index } })
  return {state, messages, show, click}
}

function users(axios) {
  const c = setup('UserSearch', axios)
  c.state.admins = [{id:1, username:'first', nickName:'A'}, {id:2, username:'second', nickName:'B'}]
  c.state.search = 'second'
  return c
}

test('filtered follow posts the visible user ID and waits for confirmation', async () => {
  const calls = []
  let resolve
  const c = users({ get: (...args) => { calls.push(args); return new Promise(r=>resolve=r) } })
  const pending = c.click(0)
  const [path, config] = calls[0]
  const params = new URLSearchParams(config?.params || path.split('?')[1])
  assert.equal(params.get('collectUserId'), '2')
  assert.equal(params.get('userId'), '8')
  assert.deepEqual(c.messages, [])
  await c.click(0)
  assert.equal(calls.length, 1)
  resolve({data:'true'})
  await pending
  assert.deepEqual(c.messages, ['success'])
})

test('negative and failed responses allow a retry, with no false success', async () => {
  let calls = 0
  const c = users({ get: async () => {
    if (++calls === 1) return {data:'false'}
    if (calls === 2) throw Error('offline')
    return {data:true}
  }})
  for(let i=0;i<3;i++) await c.click(0)
  assert.deepEqual(c.messages, ['error','error','success'])
})

test('logged out users cannot send follow requests', async () => {
  const c = users({ get: () => assert.fail('requested') })
  c.state.$store.state.isLogin = false
  await c.click(0)
  assert.deepEqual(c.messages,['error'])
})

test('missing user fields and blank search', () => {
  const c = users({})
  c.state.admins[0].nickName = null
  c.state.search = ' SECOND '
  assert.equal(c.show()[0].id,2)
  c.state.search = ' '
  assert.equal(c.show().length,2)
})

test('article missing fields do not hide later matches', () => {
  const c = setup('ArticleSearch', {})
  c.state.articles = [{ title:null }, { category:'Vue', author:null }, { tags:'Vue3' }]
  c.state.search = ' vUe '
  assert.equal(c.show().length, 2)
})

test('filter choices deduplicate names, sort and omit empty fields', () => {
  const c = setup('ArticleSearch', {})
  c.state.articles = [{category:' Vue ', author:' B'}, {category:'Vue', author:'A'}, {author:'A '}, {category:null}]
  assert.deepEqual([...c.state.categories], ['Vue'])
  assert.deepEqual([...c.state.authors], ['A','B'])
})

test('exact category and author intersect with tag keyword, clear restores all rows', () => {
  const c = setup('ArticleSearch', {})
  c.state.articles = [{id:1,category:' Vue ',author:'李',tags:'SPA'}, {id:2,category:'Vue3',author:'李',tags:'SPA'},
    {id:3,category:'Vue',author:'李一',tags:'SPA'}, {id:4,category:'Vue',author:'李',tags:'SSR'}, {}]
  c.state.category='Vue'
  assert.equal(c.show().length,3)
  c.state.author='李'
  assert.equal(c.show().length,2)
  c.state.search=' spa '
  assert.equal(c.show().length,1)
  assert.equal(c.show()[0].id,1)
  c.state.search='无结果'
  assert.equal(c.show().length,0)
  c.state.resetFilters()
  assert.equal(c.show().length,5)
})

test('optional body and abstract search are literal, leave metadata search unchanged', () => {
  const { state } = setup('ArticleSearch', {})
  state.articles = [
    { title: 'first', content: 'a [Vue] example' },
    { title: 'second', tabloid: '使用 [vue] 组件' },
    { title: '[Vue] in title' }, { title: 'third', content: null }
  ]
  state.search = ' [VUE] '
  assert.equal(state.filteredArticles.length, 1)
  state.includeBody = true
  assert.equal(state.filteredArticles.length, 3)
  state.resetFilters()
  assert.equal(state.includeBody, false)
  assert.equal(state.filteredArticles.length, 4)
})

test('reader moves through the filtered results and remembers its page', () => {
  const { state } = setup('ArticleSearch', {})
  state.articles = Array.from({ length: 25 }, (_, id) => ({ id, author: id % 2 ? '甲' : '乙' }))
  state.author = '乙'
  state.openArticle(state.filteredArticles[9])
  assert.equal(state.activeArticle.id, 18)
  state.stepArticle(1)
  assert.equal(state.activeArticle.id, 20)
  assert.equal(state.page, 2)
  assert.equal(state.pageArticles.length, 3)
  state.stepArticle(1)
  state.stepArticle(1)
  state.stepArticle(1)
  assert.equal(state.activeArticle.id, 24)
  state.resetFilters()
  assert.equal(state.page, 1)
  assert.equal(state.readerOpen, false)
})

test('reader text stays literal, including markup and non-ASCII characters', () => {
  const { state } = setup('ArticleSearch', {})
  state.search = '[X]'
  const text = '<img src=test>[x] • 一条 [X] 示例'
  const parts = state.highlight(text)
  assert.equal(parts.map(p => p.text).join(''), text)
  assert.equal(parts.filter(p => p.hit).length, 2)
  assert.equal(state.highlight(null).length, 0)
  state.search = ' '
  assert.equal(state.highlight(text)[0].text, text)
})
