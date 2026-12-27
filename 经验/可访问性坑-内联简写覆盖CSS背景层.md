# 可访问性坑：内联 `style.background` 简写会吃掉 CSS 的背景图

## 症状

在 CSS 里给某个元素加了压深用的背景层：

```css
.tile { background-image: linear-gradient(rgba(16,12,24,0.62), rgba(16,12,24,0.62)); }
```

刷新后对比度**一点没变**，仍是 1.4:1。

## 原因

JS 里给同一个元素赋色用了简写属性：

```js
el.style.background = cfg.color;   // ← 这一行把 background-image 重置成 none
```

`background` 是简写，赋值等价于重置 `background-color` / `background-image` / `background-position` /
`background-size` / `background-repeat` 等**全部子属性**。内联样式优先级又高于外部 CSS，
于是刚加的渐变被无声清掉。

## 正确写法

```js
el.style.backgroundColor = cfg.color;   // 只动底色，保留 CSS 的背景图层叠
```

## 排查要点

- 这类问题**读 CSS 读不出来**，只有「改完复测数字没动」才会暴露；
- 更一般的规律：凡是「CSS 加了样式但界面无变化」，先查该元素有没有被 JS 用简写属性覆盖
  （`style.background` / `style.border` / `style.font` / `style.transition` / `style.flex` 都算）；
- 压深方案本身也值得记：**当元素底色来自数据（剧情语义色、用户内容）不能改时，
  用 `background-image` 叠一层半透明深色**，既保色相区分度又提对比度。
