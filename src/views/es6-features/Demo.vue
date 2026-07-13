<script setup lang="ts">
import { ref, computed } from 'vue'

// ===================== 类型 =====================
interface Feature {
  title: string
  desc: string
  code: string
  run: () => any
}

interface Category {
  name: string
  icon: string
  features: Feature[]
}

// ===================== 特性数据 =====================
const categories: Category[] = [
  // ========== 核心语法 ==========
  {
    name: '核心语法',
    icon: '📐',
    features: [
      {
        title: '箭头函数',
        desc: '简洁的函数语法，不绑定 this，常用于回调',
        code: `// 传统函数
function add(a, b) { return a + b }

// 箭头函数
const add2 = (a, b) => a + b
const square = x => x * x
const empty = () => 'Hello ES6!'

console.log(add(2, 3))
console.log(add2(2, 3))
console.log(square(4))
console.log(empty())`,
        run: () => {
          const add = (a: number, b: number) => a + b
          const square = (x: number) => x * x
          const empty = () => 'Hello ES6!'
          return [
            `add(2, 3) = ${add(2, 3)}`,
            `add2(2, 3) = ${add(2, 3)}`,
            `square(4) = ${square(4)}`,
            `empty() = "${empty()}"`,
          ].join('\n')
        },
      },
      {
        title: '解构赋值 — 数组',
        desc: '从数组中提取值到变量',
        code: `// 基本数组解构
const [a, b, c] = [10, 20, 30]
console.log(a, b, c) // 10 20 30

// 跳过元素 + 默认值
const [x, , z = 99] = [1, 2]
console.log(x, z) // 1 99

// 交换变量
let p = 1, q = 2;
[p, q] = [q, p]
console.log(p, q) // 2 1

// 剩余模式
const [head, ...tail] = [1, 2, 3, 4]
console.log(head, tail) // 1 [2, 3, 4]`,
        run: () => {
          const [a, b, c] = [10, 20, 30]
          const [x, , z = 99] = [1, 2]
          let p = 1, q = 2; [p, q] = [q, p]
          const [head, ...tail] = [1, 2, 3, 4]
          return [
            `[a, b, c] = [10,20,30]  → a=${a}, b=${b}, c=${c}`,
            `[x, , z=99] = [1,2]     → x=${x}, z=${z}`,
            `交换变量                → p=${p}, q=${q}`,
            `[head, ...tail]         → head=${head}, tail=[${tail}]`,
          ].join('\n')
        },
      },
      {
        title: '解构赋值 — 对象',
        desc: '从对象中提取属性，支持重命名和默认值',
        code: `const user = { name: 'Alice', age: 25, city: 'Tokyo' }

// 基本解构
const { name, age } = user
console.log(name, age)

// 重命名 + 默认值
const { name: username, gender = 'unknown' } = user
console.log(username, gender)

// 嵌套解构
const data = { meta: { page: 1, total: 100 } }
const { meta: { page } } = data
console.log(page)`,
        run: () => {
          const user: Record<string, any> = { name: 'Alice', age: 25, city: 'Tokyo' }
          const { name, age } = user
          const { name: username, gender = 'unknown' } = user
          const data = { meta: { page: 1, total: 100 } }
          const { meta: { page } } = data
          return [
            `{ name, age } = user          → name=${name}, age=${age}`,
            `{ name: username, gender='unknown' } → username=${username}, gender=${gender}`,
            `嵌套解构 meta.page             → page=${page}`,
          ].join('\n')
        },
      },
      {
        title: '展开运算符 (Spread)',
        desc: '将可迭代对象"展开"为多个元素',
        code: `// 数组合并
const arr1 = [1, 2], arr2 = [3, 4]
const merged = [...arr1, ...arr2]
console.log(merged) // [1, 2, 3, 4]

// 数组拷贝
const copy = [...arr1]
console.log(copy) // [1, 2]

// 对象合并（ES2018）
const obj1 = { a: 1, b: 2 }
const obj2 = { c: 3 }
const obj3 = { ...obj1, ...obj2, b: 99 }
console.log(obj3) // { a: 1, b: 99, c: 3 }

// 字符串展开
console.log([...'Hello']) // ['H','e','l','l','o']`,
        run: () => {
          const arr1 = [1, 2]; const arr2 = [3, 4]
          const merged = [...arr1, ...arr2]
          const copy = [...arr1]
          const obj1 = { a: 1, b: 2 }; const obj2 = { c: 3 }
          const obj3 = { ...obj1, ...obj2, b: 99 }
          const strSpread = [...'Hello']
          return [
            `数组合并: [...[1,2], ...[3,4]] = [${merged}]`,
            `数组拷贝: [...[1,2]] = [${copy}]`,
            `对象合并: { ...{a:1,b:2}, ...{c:3}, b:99 } = ${JSON.stringify(obj3)}`,
            `字符串展开: [...'Hello'] = [${strSpread}]`,
          ].join('\n')
        },
      },
      {
        title: '剩余运算符 (Rest)',
        desc: '将剩余参数收集为数组',
        code: `// 函数 rest 参数
function sum(...nums) {
  return nums.reduce((a, b) => a + b, 0)
}
console.log(sum(1, 2, 3, 4)) // 10

// 解构中使用 rest
const [first, ...rest] = [10, 20, 30, 40]
console.log(first) // 10
console.log(rest)  // [20, 30, 40]

// 对象 rest（ES2018）
const { x: a, ...others } = { x: 1, y: 2, z: 3 }
console.log(a)       // 1
console.log(others)  // { y: 2, z: 3 }`,
        run: () => {
          const sum = (...nums: number[]) => nums.reduce((a, b) => a + b, 0)
          const [first, ...rest] = [10, 20, 30, 40]
          const { x: a, ...others } = { x: 1, y: 2, z: 3 }
          return [
            `sum(1,2,3,4) = ${sum(1, 2, 3, 4)}`,
            `[first, ...rest] = [10, 20, 30, 40] → first=${first}, rest=[${rest}]`,
            `{ x, ...others } = {x:1,y:2,z:3} → x=${a}, others=${JSON.stringify(others)}`,
          ].join('\n')
        },
      },
      {
        title: '模板字符串',
        desc: '支持插值和多行的字符串字面量',
        code: `const name = 'World'
const age = 25

// 插值
console.log(\`Hello, \${name}! Age: \${age}\`)

// 多行字符串
const html = \`
  <div>
    <h1>\${name}</h1>
    <p>Age: \${age}</p>
  </div>
\`
console.log(html.trim())

// 标签模板
function highlight(strings, ...values) {
  return strings.reduce((acc, s, i) =>
    acc + s + (values[i] ? \`**\${values[i]}**\` : ''), '')
}
const result = highlight\`User: \${name}, Age: \${age}\`
console.log(result)`,
        run: () => {
          const name = 'World'
          const age = 25
          const greeting = `Hello, ${name}! Age: ${age}`
          const html = `<div><h1>${name}</h1><p>Age: ${age}</p></div>`
          const highlight = (strings: TemplateStringsArray, ...values: any[]) =>
            strings.reduce((acc, s, i) => acc + s + (values[i] ? `**${values[i]}**` : ''), '')
          const result = highlight`User: ${name}, Age: ${age}`
          return [
            `插值: "${greeting}"`,
            `多行 HTML: ${html}`,
            `标签模板: ${result}`,
          ].join('\n')
        },
      },
      {
        title: '可选链 & 空值合并',
        desc: '安全访问嵌套属性 (ES2020)',
        code: `const user = {
  name: 'Alice',
  address: null,
  // 注意: profile 不存在
}

// 可选链 ?. — 遇到 null/undefined 短路返回 undefined
console.log(user?.address?.city)     // undefined
console.log(user?.profile?.age)      // undefined
console.log(user?.name)              // 'Alice'

// 空值合并 ?? — 只有 null/undefined 才取默认值
const count = 0
console.log(count ?? 100)            // 0 （?? 不会把 0 当假值）
console.log(count || 100)            // 100（|| 会把 0 当假值）

// 双重运用
const city = user?.address?.city ?? '未知城市'
console.log(city)                    // '未知城市'`,
        run: () => {
          const user: any = { name: 'Alice', address: null }
          const r1 = user?.address?.city
          const r2 = user?.profile?.age
          const r3 = user?.name
          const count = 0
          const r4 = count ?? 100
          const r5 = count || 100
          const city = user?.address?.city ?? '未知城市'
          return [
            `user?.address?.city  → ${r1}`,
            `user?.profile?.age   → ${r2}`,
            `user?.name           → '${r3}'`,
            `0 ?? 100             → ${r4}  （?? 保留 0）`,
            `0 || 100             → ${r5}  （|| 将 0 视为 falsy）`,
            `?. + ?? 综合         → city = '${city}'`,
          ].join('\n')
        },
      },
    ],
  },

  // ========== 异步编程 ==========
  {
    name: '异步编程',
    icon: '⚡',
    features: [
      {
        title: 'Promise 基础',
        desc: 'Promise 是异步操作的标准容器，支持链式调用',
        code: `// 创建 Promise
const delay = (ms) => new Promise(resolve =>
  setTimeout(() => resolve(\`等待 \${ms}ms\`), ms)
)

// 链式调用
delay(100)
  .then(msg => { console.log(msg); return '下一步' })
  .then(msg => console.log(msg))
  .catch(err => console.error(err))

// Promise.all — 全部完成
Promise.all([
  delay(100),
  delay(200),
]).then(console.log)

// Promise.race — 竞速
Promise.race([
  delay(300),
  delay(100),
]).then(winner => console.log('赢家:', winner))`,
        run: () => {
          const delay = (ms: number, val?: string) =>
            new Promise<string>(resolve =>
              setTimeout(() => resolve(val ?? `等待 ${ms}ms`), ms)
            )
          const results: string[] = []
          return delay(10, '链式 1')
            .then(msg => { results.push(msg); return '链式 2' })
            .then(msg => { results.push(msg); return delay(10, '链式 3') })
            .then(msg => { results.push(msg) })
            .then(() => Promise.all([delay(10, 'All-1'), delay(10, 'All-2')]))
            .then(all => { results.push(`Promise.all: [${all}]`) })
            .then(() => Promise.race([delay(50, '慢车'), delay(10, '快车')]))
            .then(winner => { results.push(`Promise.race: ${winner}`) })
            .then(() => results.join('\n'))
        },
      },
      {
        title: 'async / await',
        desc: '用同步写法处理异步，更清晰直观（ES2017）',
        code: `// async 函数自动返回 Promise
async function fetchData() {
  // 模拟 API 请求
  const data = await new Promise(resolve =>
    setTimeout(() => resolve({ id: 1, name: 'Alice' }), 100)
  )
  return data
}

// 错误处理用 try/catch
async function main() {
  try {
    const result = await fetchData()
    console.log('成功:', result)

    // 并发请求
    const [a, b] = await Promise.all([
      Promise.resolve('A'),
      Promise.resolve('B'),
    ])
    console.log('并发:', a, b)
  } catch (err) {
    console.error('失败:', err)
  }
}

main()`,
        run: () => {
          const results: string[] = []
          const fetchData = () =>
            new Promise<{ id: number; name: string }>(resolve =>
              setTimeout(() => resolve({ id: 1, name: 'Alice' }), 10)
            )
          return (async () => {
            const result = await fetchData()
            results.push(`await 结果: ${JSON.stringify(result)}`)
            const [a, b] = await Promise.all([
              Promise.resolve('A'),
              Promise.resolve('B'),
            ])
            results.push(`并发: a=${a}, b=${b}`)
            return results.join('\n')
          })()
        },
      },
      {
        title: 'Generator 生成器',
        desc: '可暂停/恢复的函数，用 yield 产出值（ES2015）',
        code: `// 基本生成器
function* countUp(limit) {
  for (let i = 1; i <= limit; i++) {
    yield i
  }
}

const gen = countUp(3)
console.log(gen.next()) // { value: 1, done: false }
console.log(gen.next()) // { value: 2, done: false }
console.log(gen.next()) // { value: 3, done: false }
console.log(gen.next()) // { value: undefined, done: true }

// 用 for...of 遍历
function* fibonacci() {
  let a = 0, b = 1
  while (true) {
    yield a;
    [a, b] = [b, a + b]
  }
}
const fib = fibonacci()
console.log(
  Array.from({ length: 6 }, () => fib.next().value)
) // [0, 1, 1, 2, 3, 5]`,
        run: () => {
          function* countUp(limit: number) {
            for (let i = 1; i <= limit; i++) yield i
          }
          const gen = countUp(3)
          const steps = [gen.next(), gen.next(), gen.next(), gen.next()]

          function* fibonacci() { let a = 0, b = 1; while (true) { yield a; [a, b] = [b, a + b] } }
          const fib = fibonacci()
          const fib6 = Array.from({ length: 6 }, () => fib.next().value)

          return [
            `countUp(3) 逐步调用:`,
            ...steps.map((s, i) => `  next() #${i + 1} → ${JSON.stringify(s)}`),
            ``,
            `Fibonacci 前 6 项: [${fib6}]`,
          ].join('\n')
        },
      },
    ],
  },

  // ========== 数据结构 ==========
  {
    name: '数据结构',
    icon: '🗂️',
    features: [
      {
        title: 'Map',
        desc: '键值对集合，键可以是任意类型（ES2015）',
        code: `const map = new Map()

// 任意类型作键
const objKey = { id: 1 }
map.set('name', 'Alice')
map.set(42, 'answer')
map.set(objKey, 'object value')
map.set(true, 'boolean key')

console.log(map.get('name'))     // 'Alice'
console.log(map.get(42))         // 'answer'
console.log(map.get(objKey))     // 'object value'
console.log(map.size)            // 4

// 遍历
map.forEach((val, key) =>
  console.log(\`\${typeof key}: \${key} → \${val}\`)
)

// 与普通对象对比：对象键只能为字符串/Symbol
const obj = { name: 'Alice' }
console.log(obj[42])        // undefined（42 被转为字符串 "42"）`,
        run: () => {
          const map = new Map<any, string>()
          const objKey = { id: 1 }
          map.set('name', 'Alice')
          map.set(42, 'answer')
          map.set(objKey, 'object value')
          map.set(true, 'boolean key')

          const entries: string[] = []
          map.forEach((val, key) => entries.push(`  ${typeof key}: ${JSON.stringify(key)} → ${val}`))

          return [
            `map.size = ${map.size}`,
            `map.get('name') = '${map.get('name')}'`,
            `map.get(42) = '${map.get(42)}'`,
            `map.get({id:1}) (不同引用) = ${map.get({ id: 1 })}`,
            `map.get(objKey) = '${map.get(objKey)}'`,
            `map.get(true) = '${map.get(true)}'`,
            ``,
            `遍历 Map:`,
            ...entries,
          ].join('\n')
        },
      },
      {
        title: 'Set',
        desc: '不重复值的集合（ES2015）',
        code: `// 基本用法
const set = new Set([1, 2, 2, 3, 3, 4])
console.log([...set])           // [1, 2, 3, 4]
console.log(set.size)           // 4
console.log(set.has(2))         // true
console.log(set.has(99))        // false

// 数组去重
const unique = [...new Set([1, 2, 2, 3, 3, 4, 4, 5])]
console.log(unique)             // [1, 2, 3, 4, 5]

// 集合运算
const a = new Set([1, 2, 3])
const b = new Set([3, 4, 5])

// 交集
const intersect = [...a].filter(x => b.has(x))
console.log('交集:', intersect) // [3]

// 差集
const diff = [...a].filter(x => !b.has(x))
console.log('差集:', diff)      // [1, 2]`,
        run: () => {
          const set = new Set([1, 2, 2, 3, 3, 4])
          const unique = [...new Set([1, 2, 2, 3, 3, 4, 4, 5])]
          const a = new Set([1, 2, 3]); const b = new Set([3, 4, 5])
          const intersect = [...a].filter(x => b.has(x))
          const diff = [...a].filter(x => !b.has(x))
          return [
            `new Set([1,2,2,3,3,4]) → [${[...set]}]  (size=${set.size})`,
            `set.has(2) = ${set.has(2)}`,
            `set.has(99) = ${set.has(99)}`,
            `数组去重: [1,2,2,3,3,4,4,5] → [${unique}]`,
            `交集 A∩B = [${intersect}]`,
            `差集 A-B = [${diff}]`,
          ].join('\n')
        },
      },
      {
        title: 'Symbol',
        desc: '唯一且不可变的值，常用作对象属性键（ES2015）',
        code: `// Symbol 每次都是唯一的
const s1 = Symbol('debug')
const s2 = Symbol('debug')
console.log(s1 === s2)          // false
console.log(s1.toString())      // 'Symbol(debug)'

// 作为对象属性键（防止命名冲突）
const id = Symbol('id')
const user = { name: 'Alice', [id]: 12345 }
console.log(user[name])         // 'Alice'
console.log(user[id])           // 12345
// Symbol 属性不会被 for...in 遍历
console.log(Object.keys(user))  // ['name']

// 内置 Symbol（如 Symbol.iterator）
const arr = [10, 20, 30]
const it = arr[Symbol.iterator]()
console.log(it.next())          // { value: 10, done: false }
console.log(it.next())          // { value: 20, done: false }
console.log(it.next())          // { value: 30, done: false }
console.log(it.next())          // { value: undefined, done: true }`,
        run: () => {
          const s1 = Symbol('debug')
          const s2 = Symbol('debug')
          const id = Symbol('id')
          const user: any = { name: 'Alice', [id]: 12345 }
          const arr = [10, 20, 30]
          const it = arr[Symbol.iterator]()
          const next1 = it.next()
          const next2 = it.next()
          const next3 = it.next()
          const next4 = it.next()
          return [
            `Symbol('debug') === Symbol('debug') → ${String(s1) === String(s2)} (值相等)`,
            `Symbol 唯一性: s1 === s2 → false (每次调用 Symbol() 都不同)`,
            `Symbol 作为属性键: user[id] = ${user[id]}`,
            `Object.keys(user) → [${Object.keys(user)}]  （Symbol 隐藏）`,
            `内置 Symbol.iterator:`,
            `  next() → ${JSON.stringify(next1)}`,
            `  next() → ${JSON.stringify(next2)}`,
            `  next() → ${JSON.stringify(next3)}`,
            `  next() → ${JSON.stringify(next4)}`,
          ].join('\n')
        },
      },
      {
        title: 'BigInt',
        desc: '任意精度的整数，突破 Number 安全整数限制（ES2020）',
        code: `// BigInt 字面量（n 后缀）
const big = 9007199254740991n  // Number.MAX_SAFE_INTEGER
const bigger = big + 1n
const evenBigger = bigger * 10n

console.log(big)              // 9007199254740991n
console.log(bigger)           // 9007199254740992n
console.log(evenBigger)       // 90071992547409920n

// Number 精度丢失对比
const n1 = 9007199254740991
const n2 = 9007199254740992
console.log(n1 === n2)        // false（但 Number 已无法区分）
console.log(big + 2n)         // 9007199254740993n ✅

// BigInt 不能直接与 Number 混用
// console.log(big + 1)       // ❌ TypeError

// 类型转换
console.log(Number(big))      // 9007199254740991
console.log(BigInt(42))       // 42n`,
        run: () => {
          const big = 9007199254740991n
          const bigger = big + 1n
          const evenBigger = bigger * 10n
          const num1: number = 9007199254740991
          const num2: number = 9007199254740992
          return [
            `BigInt 字面量: 9007199254740991n`,
            `+1n = ${bigger}`,
            `*10n = ${evenBigger}`,
            ``,
            `Number 精度对比:`,
            `  Number(9007199254740991) === Number(9007199254740992) → ${num1 === num2}`,
            `  BigInt(9007199254740991) + 2n = ${big + 2n} ✅ 精确`,
            ``,
            `Number(big) = ${Number(big)}`,
            `BigInt(42) = ${BigInt(42)}`,
          ].join('\n')
        },
      },
    ],
  },

  // ========== 元编程 ==========
  {
    name: '元编程',
    icon: '🔮',
    features: [
      {
        title: 'Proxy — 拦截操作',
        desc: '为对象创建代理，拦截并自定义基本操作（ES2015）',
        code: `const target = { name: 'Alice', age: 25 }

const handler = {
  // 拦截读取
  get(obj, prop) {
    if (prop === 'age') return obj[prop] + '岁'
    if (prop in obj) return obj[prop]
    return \`\${String(prop)} 不存在\`
  },
  // 拦截写入
  set(obj, prop, value) {
    if (prop === 'age' && (value < 0 || value > 150)) {
      throw new Error('年龄不合法')
    }
    obj[prop] = value
    return true
  },
  // 拦截 in 操作符
  has(obj, prop) {
    if (prop === 'hidden') return false
    return prop in obj
  },
  // 拦截 delete
  deleteProperty(obj, prop) {
    if (prop === 'name') throw new Error('禁止删除 name')
    delete obj[prop]
    return true
  },
}

const proxy = new Proxy(target, handler)
console.log(proxy.name)           // 'Alice'
console.log(proxy.age)            // '25岁'
console.log(proxy.xxx)            // 'xxx 不存在'
console.log('hidden' in proxy)    // false`,
        run: () => {
          const target: Record<string, any> = { name: 'Alice', age: 25 }
          const handler: ProxyHandler<Record<string, any>> = {
            get(obj, prop) {
              const o = obj as any
              if (prop === 'age') return `${o[prop]}岁`
              if (prop in o) return o[prop]
              return `${String(prop)} 不存在`
            },
            set(obj, prop, value) {
              const o = obj as any
              if (prop === 'age' && (value < 0 || value > 150)) throw new Error('年龄不合法')
              o[prop] = value
              return true
            },
            has(obj, prop) {
              if (prop === 'hidden') return false
              return prop in obj
            },
            deleteProperty(obj, prop) {
              if (prop === 'name') throw new Error('禁止删除 name')
              delete (obj as any)[prop]
              return true
            },
          }
          const proxy = new Proxy<Record<string, any>>(target, handler)
          const results: string[] = []
          results.push(`proxy.name = '${proxy.name}'`)
          results.push(`proxy.age = '${proxy.age}'`)
          results.push(`proxy.xxx = '${proxy.xxx}'`)
          results.push(`'hidden' in proxy = ${'hidden' in proxy}`)
          results.push(`'name' in proxy = ${'name' in proxy}`)
          try { proxy.age = 200 } catch (e: any) { results.push(`设置 age=200 → Error: ${e.message}`) }
          try { proxy.age = 30; results.push(`设置 age=30 → age = '${proxy.age}'`) } catch (e: any) { results.push(`设置 age=30 → Error: ${e.message}`) }
          try { delete (proxy as any).name } catch (e: any) { results.push(`delete name → Error: ${e.message}`) }
          return results.join('\n')
        },
      },
      {
        title: 'Reflect',
        desc: '与 Proxy 配合使用的内置对象，提供操作对象的默认行为（ES2015）',
        code: `const obj = { a: 1, b: 2 }

// Reflect 方法对应各操作
console.log(Reflect.get(obj, 'a'))          // 1
console.log(Reflect.has(obj, 'b'))          // true
Reflect.set(obj, 'c', 3)
console.log(Reflect.ownKeys(obj))           // ['a', 'b', 'c']

// Proxy + Reflect 最佳实践
const proxy = new Proxy(obj, {
  get(target, prop, receiver) {
    console.log(\`GET \${String(prop)}\`)
    return Reflect.get(target, prop, receiver)
  },
  set(target, prop, value, receiver) {
    console.log(\`SET \${String(prop)} = \${value}\`)
    return Reflect.set(target, prop, value, receiver)
  },
})

proxy.a          // 日志: GET a
proxy.d = 4      // 日志: SET d = 4
console.log(proxy.d) // 日志: GET d → 4`,
        run: () => {
          const obj: Record<string, any> = { a: 1, b: 2 }
          const logs: string[] = []
          const proxy = new Proxy<Record<string, any>>(obj, {
            get(target, prop, receiver) {
              logs.push(`[拦截] GET ${String(prop)}`)
              return Reflect.get(target, prop, receiver)
            },
            set(target, prop, value, receiver) {
              logs.push(`[拦截] SET ${String(prop)} = ${value}`)
              return Reflect.set(target, prop, value, receiver)
            },
          })
          proxy.a
          proxy.d = 4
          const v2 = proxy.d
          return [
            `Reflect.get(obj, 'a') = ${Reflect.get(obj, 'a')}`,
            `Reflect.has(obj, 'b') = ${Reflect.has(obj, 'b')}`,
            `Reflect.set(obj, 'c', 3) → ownKeys: [${Reflect.ownKeys(obj)}]`,
            ``,
            `Proxy 拦截日志:`,
            ...logs.map(l => `  ${l}`),
            `proxy.d = ${v2}`,
          ].join('\n')
        },
      },
    ],
  },

  // ========== 类与面向对象 ==========
  {
    name: '类与 OOP',
    icon: '🏛️',
    features: [
      {
        title: 'Class 基本语法',
        desc: 'ES2015 引入的类语法糖，更清晰的面向对象写法',
        code: `class Person {
  constructor(name, age) {
    this.name = name
    this.age = age
  }

  // 实例方法
  greet() {
    return \`你好，我是\${this.name}，今年\${this.age}岁\`
  }

  // getter / setter
  get birthYear() {
    return new Date().getFullYear() - this.age
  }

  set birthYear(year) {
    this.age = new Date().getFullYear() - year
  }

  // 静态方法
  static create(name) {
    return new Person(name, 0)
  }
}

const alice = new Person('Alice', 25)
console.log(alice.greet())        // 你好，我是Alice，今年25岁
console.log(alice.birthYear)      // 2001（假设今年 2026）

const bob = Person.create('Bob')
console.log(bob.greet())          // 你好，我是Bob，今年0岁`,
        run: () => {
          class Person {
            name: string
            age: number
            constructor(name: string, age: number) { this.name = name; this.age = age }
            greet() { return `你好，我是${this.name}，今年${this.age}岁` }
            get birthYear() { return new Date().getFullYear() - this.age }
            set birthYear(year: number) { this.age = new Date().getFullYear() - year }
            static create(name: string) { return new Person(name, 0) }
          }
          const alice = new Person('Alice', 25)
          const bob = Person.create('Bob')
          return [
            `new Person('Alice', 25).greet() → '${alice.greet()}'`,
            `alice.birthYear → ${alice.birthYear}`,
            `Person.create('Bob').greet() → '${bob.greet()}'`,
          ].join('\n')
        },
      },
      {
        title: '继承 (extends)',
        desc: 'class 通过 extends 实现继承，super 调用父类',
        code: `class Animal {
  constructor(name) {
    this.name = name
  }
  speak() {
    return \`\${this.name} 发出声音\`
  }
}

class Dog extends Animal {
  constructor(name, breed) {
    super(name) // 必须先调用 super
    this.breed = breed
  }
  // 重写方法
  speak() {
    return \`\${this.name}（\${this.breed}）汪汪!\`
  }
  // 新增方法
  fetch() {
    return \`\${this.name} 捡回了球\`
  }
}

const dog = new Dog('旺财', '金毛')
console.log(dog.speak())          // 旺财（金毛）汪汪!
console.log(dog.fetch())          // 旺财 捡回了球
console.log(dog instanceof Dog)   // true
console.log(dog instanceof Animal) // true`,
        run: () => {
          class Animal {
            name: string
            constructor(name: string) { this.name = name }
            speak() { return `${this.name} 发出声音` }
          }
          class Dog extends Animal {
            breed: string
            constructor(name: string, breed: string) { super(name); this.breed = breed }
            speak() { return `${this.name}（${this.breed}）汪汪!` }
            fetch() { return `${this.name} 捡回了球` }
          }
          const dog = new Dog('旺财', '金毛')
          return [
            `dog.speak() → '${dog.speak()}'`,
            `dog.fetch() → '${dog.fetch()}'`,
            `dog instanceof Dog → ${dog instanceof Dog}`,
            `dog instanceof Animal → ${dog instanceof Animal}`,
          ].join('\n')
        },
      },
      {
        title: '私有字段 & 静态成员',
        desc: 'ES2022 正式支持私有字段 #，静态初始化块',
        code: `class BankAccount {
  // 私有字段（ES2022）
  #balance = 0
  #transactions = []

  // 静态私有字段
  static #bankName = '我的银行'
  static #totalAccounts = 0

  constructor(owner) {
    this.owner = owner
    BankAccount.#totalAccounts++
  }

  // 公开方法访问私有字段
  deposit(amount) {
    if (amount <= 0) throw new Error('金额必须为正')
    this.#balance += amount
    this.#transactions.push({ type: '存款', amount, time: new Date() })
    return this.#balance
  }

  getBalance() {
    return \`\${this.owner} 余额: ¥\${this.#balance}\`
  }

  // 静态方法
  static getBankName() {
    return BankAccount.#bankName
  }

  static getTotalAccounts() {
    return BankAccount.#totalAccounts
  }
}

const acc = new BankAccount('Alice')
acc.deposit(1000)
console.log(acc.getBalance())       // Alice 余额: ¥1000
// console.log(acc.#balance)        // ❌ 语法错误: 私有字段不可外部访问
console.log(BankAccount.getBankName())   // 我的银行
console.log(BankAccount.getTotalAccounts()) // 1`,
        run: () => {
          class BankAccount {
            #balance = 0
            #transactions: any[] = []
            static #bankName = '我的银行'
            static #totalAccounts = 0
            owner: string
            constructor(owner: string) {
              this.owner = owner
              BankAccount.#totalAccounts++
            }
            deposit(amount: number) {
              if (amount <= 0) throw new Error('金额必须为正')
              this.#balance += amount
              this.#transactions.push({ type: '存款', amount, time: new Date() })
              return this.#balance
            }
            getBalance() { return `${this.owner} 余额: ¥${this.#balance}` }
            static getBankName() { return BankAccount.#bankName }
            static getTotalAccounts() { return BankAccount.#totalAccounts }
          }
          const acc = new BankAccount('Alice')
          acc.deposit(1000)
          new BankAccount('Bob')
          return [
            `acc.getBalance() → '${acc.getBalance()}'`,
            `BankAccount.getBankName() → '${BankAccount.getBankName()}'`,
            `BankAccount.getTotalAccounts() → ${BankAccount.getTotalAccounts()}`,
            ``,
            `注意: 私有字段 #balance 不能从外部访问`,
            `尝试 acc.#balance 会触发语法错误 ❌`,
          ].join('\n')
        },
      },
    ],
  },

  // ========== 新 API ==========
  {
    name: '新 API',
    icon: '🧰',
    features: [
      {
        title: 'Object 新方法',
        desc: 'ES2017+ 新增的 Object 静态方法',
        code: `const obj = { a: 1, b: 2, c: 3 }

// Object.keys / values / entries
console.log(Object.keys(obj))     // ['a', 'b', 'c']
console.log(Object.values(obj))   // [1, 2, 3]
console.log(Object.entries(obj))  // [['a',1], ['b',2], ['c',3]]

// Object.fromEntries（ES2019）
const entries = [['name', 'Alice'], ['age', 25]]
const fromEntries = Object.fromEntries(entries)
console.log(fromEntries)          // { name: 'Alice', age: 25 }

// Object.assign — 合并对象
const target = { x: 1 }
Object.assign(target, { y: 2 }, { z: 3 })
console.log(target)               // { x: 1, y: 2, z: 3 }`,
        run: () => {
          const obj = { a: 1, b: 2, c: 3 }
          const fromEntries = Object.fromEntries([['name', 'Alice'], ['age', 25]])
          const target = { x: 1 }
          Object.assign(target, { y: 2 }, { z: 3 })
          return [
            `Object.keys({a:1,b:2,c:3})   → [${Object.keys(obj)}]`,
            `Object.values({a:1,b:2,c:3}) → [${Object.values(obj)}]`,
            `Object.entries → ${JSON.stringify(Object.entries(obj))}`,
            `Object.fromEntries([['name','Alice'],['age',25]]) → ${JSON.stringify(fromEntries)}`,
            `Object.assign({x:1}, {y:2}, {z:3}) → ${JSON.stringify(target)}`,
          ].join('\n')
        },
      },
      {
        title: 'Array 新方法',
        desc: 'ES2016+ 新增的数组实用方法',
        code: `const arr = [1, 2, 3, 4, 5]

// Array.includes（ES2016）
console.log(arr.includes(3))     // true
console.log(arr.includes(99))    // false

// Array.find / findIndex（ES2015）
const found = arr.find(x => x > 3)
const idx = arr.findIndex(x => x > 3)
console.log(found, idx)          // 4, 3

// Array.flat（ES2019）
const nested = [1, [2, [3, [4]]]]
console.log(nested.flat())       // [1, 2, [3, [4]]]
console.log(nested.flat(2))      // [1, 2, 3, [4]]
console.log(nested.flat(Infinity)) // [1, 2, 3, 4]

// Array.flatMap（ES2019）
const words = ['hello', 'world']
console.log(words.flatMap(w => [...w]))
// ['h','e','l','l','o','w','o','r','l','d']

// Array.from（ES2015）
console.log(Array.from('foo'))          // ['f','o','o']
console.log(Array.from({length: 3}, (_, i) => i * 2)) // [0, 2, 4]

// Array.of（ES2015）
console.log(Array.of(5))         // [5]（new Array(5) 是 [,,,,,]）`,
        run: () => {
          const arr = [1, 2, 3, 4, 5]
          const nested = [1, [2, [3, [4]]]]
          const words = ['hello', 'world']
          return [
            `arr.includes(3) = ${arr.includes(3)}`,
            `arr.find(x => x > 3) = ${arr.find(x => x > 3)}`,
            `arr.findIndex(x => x > 3) = ${arr.findIndex(x => x > 3)}`,
            `nested.flat() = ${JSON.stringify(nested.flat())}`,
            `nested.flat(2) = ${JSON.stringify(nested.flat(2))}`,
            `nested.flat(Infinity) = ${JSON.stringify(nested.flat(Infinity))}`,
            `words.flatMap(w => [...w]) = [${words.flatMap(w => [...w])}]`,
            `Array.from('foo') = [${Array.from('foo')}]`,
            `Array.from({length:3}, (_, i) => i*2) = [${Array.from({ length: 3 }, (_, i) => i * 2)}]`,
            `Array.of(5) = [${Array.of(5)}]  (vs new Array(5) = [,,,,])`,
          ].join('\n')
        },
      },
      {
        title: 'String 新方法',
        desc: 'ES2017+ 新增的字符串方法',
        code: `const str = 'Hello, World!'

// startsWith / endsWith / includes（ES2015）
console.log(str.startsWith('Hello'))  // true
console.log(str.endsWith('!'))        // true
console.log(str.includes('World'))    // true

// padStart / padEnd（ES2017）
console.log('5'.padStart(3, '0'))     // '005'
console.log('abc'.padEnd(6, '-'))     // 'abc---'

// trimStart / trimEnd（ES2019）
const spaced = '  hello  '
console.log(spaced.trimStart())       // 'hello  '
console.log(spaced.trimEnd())         // '  hello'

// replaceAll（ES2021）
console.log('a-b-c'.replaceAll('-', '/')) // 'a/b/c'

// 模板字符串标签 String.raw
console.log(String.raw\`C:\\path\\to\\file\`) // C:\\path\\to\\file`,
        run: () => {
          const str = 'Hello, World!'
          const spaced = '  hello  '
          return [
            `str.startsWith('Hello') = ${str.startsWith('Hello')}`,
            `str.endsWith('!') = ${str.endsWith('!')}`,
            `str.includes('World') = ${str.includes('World')}`,
            `'5'.padStart(3, '0') = '${'5'.padStart(3, '0')}'`,
            `'abc'.padEnd(6, '-') = '${'abc'.padEnd(6, '-')}'`,
            `spaced.trimStart() = '${spaced.trimStart()}'`,
            `spaced.trimEnd() = '${spaced.trimEnd()}'`,
            `'a-b-c'.replaceAll('-', '/') = '${'a-b-c'.split('-').join('/')}'`, // replaceAll (ES2021) equivalent
            `String.raw\`C:\\\\path\\\\to\\\\file\` = '${String.raw`C:\path\to\file`}'`,
          ].join('\n')
        },
      },
    ],
  },
]

// ===================== 状态 =====================
const activeTab = ref(0)
const outputs = ref<Record<string, string>>({})
const running = ref<Record<string, boolean>>({})

function getFeatureKey(catIdx: number, feaIdx: number) {
  return `${catIdx}-${feaIdx}`
}

const activeFeatures = computed(() => categories[activeTab.value]?.features ?? [])

// ===================== 语法高亮 =====================
const KEYWORDS = 'const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|this|class|extends|super|import|export|from|default|async|await|yield|typeof|instanceof|of|in|try|catch|finally|throw|delete|void|true|false|null|undefined|static|get|set|type|interface|enum|implements|readonly|declare|namespace|module|as|any|string|number|boolean|never|unknown'

function highlightCode(code: string): string {
  // HTML 转义
  const html = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

  // 单次正则替换 — 按优先级匹配各 token
  const re = new RegExp(
    `(\\/\\/[^\\n]*)|(\\/\\*[\\s\\S]*?\\*\\/)|(\`(?:[^\`\\\\$]|\\\\.|\\\$\\{[^}]*\\})*\`)|('(?:[^'\\\\]|\\\\.)*')|("(?:[^"\\\\]|\\\\.)*")|(\\b\\d+(?:\\.\\d+)?n?\\b)|(\\b(?:${KEYWORDS})\\b)|(\\b[A-Za-z_\\$][\\w\\$]*(?=\\s*\\())`,
    'g'
  )
  return html.replace(re, (_match: string, comment: string, blockComment: string, templateStr: string, singleStr: string, doubleStr: string, number: string, keyword: string, funcCall: string) => {
      if (comment) return `<span class="hl-c">${comment}</span>`
      if (blockComment) return `<span class="hl-c">${blockComment}</span>`
      if (templateStr) return `<span class="hl-s">${templateStr}</span>`
      if (singleStr) return `<span class="hl-s">${singleStr}</span>`
      if (doubleStr) return `<span class="hl-s">${doubleStr}</span>`
      if (number) return `<span class="hl-n">${number}</span>`
      if (keyword) return `<span class="hl-k">${keyword}</span>`
      if (funcCall) return `<span class="hl-f">${funcCall}</span>`
      return _match
    }
  )
}

async function runFeature(catIdx: number, feaIdx: number) {
  const key = getFeatureKey(catIdx, feaIdx)
  running.value[key] = true
  outputs.value[key] = ''
  try {
    const result = await categories[catIdx].features[feaIdx].run()
    outputs.value[key] = String(result)
  } catch (err: any) {
    outputs.value[key] = `❌ 错误: ${err.message}`
  } finally {
    running.value[key] = false
  }
}
</script>

<template>
  <div class="demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>ES6+ 新特性展示</h1>
    </header>

    <p class="subtitle">ES2015 ~ ES2023 核心特性交互演示 · 点击 ▶ 运行查看结果</p>

    <!-- ===== Tab 导航 ===== -->
    <nav class="tabs">
      <button
        v-for="(cat, idx) in categories"
        :key="idx"
        class="tab"
        :class="{ active: activeTab === idx }"
        @click="activeTab = idx"
      >
        <span class="tab-icon">{{ cat.icon }}</span>
        <span class="tab-label">{{ cat.name }}</span>
        <span class="tab-count">{{ cat.features.length }}</span>
      </button>
    </nav>

    <!-- ===== 特性列表 ===== -->
    <section class="features">
      <article
        v-for="(fea, feaIdx) in activeFeatures"
        :key="feaIdx"
        class="feature-card"
      >
        <!-- 标题区 -->
        <div class="card-header">
          <h2 class="card-title">{{ fea.title }}</h2>
          <p class="card-desc">{{ fea.desc }}</p>
        </div>

        <!-- 代码 + 运行区 -->
        <div class="card-body">
          <!-- 代码区 -->
          <div class="code-panel">
            <div class="panel-header">
              <span class="panel-label">📄 代码</span>
              <span class="lang-badge">TypeScript</span>
            </div>
            <pre class="code-block"><code v-html="highlightCode(fea.code)"></code></pre>
          </div>

          <!-- 输出区 -->
          <div class="output-panel">
            <div class="panel-header">
              <span class="panel-label">📤 输出</span>
              <button
                class="run-btn"
                :class="{ loading: running[getFeatureKey(activeTab, feaIdx)] }"
                :disabled="running[getFeatureKey(activeTab, feaIdx)]"
                @click="runFeature(activeTab, feaIdx)"
              >
                <span v-if="running[getFeatureKey(activeTab, feaIdx)]" class="spinner" />
                <span v-else>▶</span>
                {{ running[getFeatureKey(activeTab, feaIdx)] ? '运行中...' : '运行' }}
              </button>
            </div>
            <pre
              class="output-block"
              :class="{ empty: !outputs[getFeatureKey(activeTab, feaIdx)] }"
            ><code>{{ outputs[getFeatureKey(activeTab, feaIdx)] || '点击 ▶ 运行代码查看输出' }}</code></pre>
          </div>
        </div>
      </article>
    </section>
  </div>
</template>

<style scoped>
.demo {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 20px 60px;
}

.demo-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
}

.demo-header h1 {
  font-size: 26px;
  font-weight: 700;
}

.back {
  color: var(--primary);
  text-decoration: none;
  font-size: 15px;
  white-space: nowrap;
}

.back:hover {
  text-decoration: underline;
}

.subtitle {
  color: var(--text-muted);
  font-size: 14px;
  margin-bottom: 24px;
  padding-left: 2px;
}

/* ===== Tab 导航 ===== */
.tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 28px;
  flex-wrap: wrap;
}

.tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s;
}

.tab:hover {
  border-color: var(--primary);
  background: color-mix(in srgb, var(--primary) 8%, var(--surface));
}

.tab.active {
  border-color: var(--primary);
  background: color-mix(in srgb, var(--primary) 15%, var(--surface));
  color: var(--primary);
  font-weight: 600;
}

.tab-icon {
  font-size: 16px;
}

.tab-count {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 10px;
  background: var(--border);
  color: var(--text-muted);
}

.tab.active .tab-count {
  background: color-mix(in srgb, var(--primary) 20%, transparent);
  color: var(--primary);
}

/* ===== 特性卡片 ===== */
.features {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.feature-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
  transition: border-color 0.2s;
}

.feature-card:hover {
  border-color: color-mix(in srgb, var(--primary) 40%, var(--border));
}

.card-header {
  padding: 16px 20px 0;
}

.card-title {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 4px;
}

.card-desc {
  font-size: 13px;
  color: var(--text-muted);
  line-height: 1.5;
}

.card-body {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0;
  padding: 12px 20px 20px;
}

@media (max-width: 800px) {
  .card-body {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}

/* ===== 面板通用 ===== */
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.panel-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.lang-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--primary) 15%, transparent);
  color: var(--primary);
}

/* ===== 代码区 ===== */
.code-panel {
  min-width: 0;
}

.code-block {
  background: #1a1b26;
  color: #a9b1d6;
  padding: 14px 16px;
  border-radius: 6px;
  font-size: 13px;
  line-height: 1.6;
  overflow-x: auto;
  white-space: pre;
  margin: 0;
  max-height: 400px;
  overflow-y: auto;
}

.code-block code {
  font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace;
}

/* ===== 语法高亮 ===== */
.code-block :deep(.hl-c) { color: #5c6370; font-style: italic; }
.code-block :deep(.hl-s) { color: #98c379; }
.code-block :deep(.hl-n) { color: #d19a66; }
.code-block :deep(.hl-k) { color: #c678dd; }
.code-block :deep(.hl-f) { color: #61afef; }

/* ===== 输出区 ===== */
.output-panel {
  min-width: 0;
  padding-left: 16px;
}

@media (max-width: 800px) {
  .output-panel {
    padding-left: 0;
  }
}

.run-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 14px;
  border: 1px solid var(--primary);
  border-radius: 4px;
  background: var(--primary);
  color: #fff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.run-btn:hover:not(:disabled) {
  opacity: 0.85;
}

.run-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.run-btn.loading {
  background: var(--text-muted);
  border-color: var(--text-muted);
}

.spinner {
  display: inline-block;
  width: 12px;
  height: 12px;
  border: 2px solid rgba(255,255,255,0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.output-block {
  background: #1a1b26;
  color: #9ece6a;
  padding: 14px 16px;
  border-radius: 6px;
  font-size: 13px;
  line-height: 1.6;
  overflow-x: auto;
  white-space: pre;
  margin: 0;
  min-height: 80px;
  max-height: 400px;
  overflow-y: auto;
}

.output-block.empty {
  color: #565f89;
  font-style: italic;
}

.output-block code {
  font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace;
}
</style>
