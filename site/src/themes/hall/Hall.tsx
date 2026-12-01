import { useEffect, useRef } from 'react';
import { attachHall } from './engine';

// 三个包都从本站 /downloads 直下（nginx 挂 /opt/txxt-sync/downloads）。
// 不写 GitHub Release 直链：跨域 <a download> 会被浏览器忽略，点了会跳到
// github.com 的仓库页，国内还常被断流。同域 + octet-stream 才是"点一下就开始下"。
const DESKTOP_DOWNLOAD = '/downloads/TxxT-Setup-1.4.9.exe';
const ANDROID_DOWNLOAD = '/downloads/TxxT-Android-1.2.2.apk';
const TOOLBOX_DOWNLOAD = '/downloads/Toolbox-Setup-0.1.3.exe';

/**
 * 官网首页：只回答两件事 —— 「有什么工具」「有什么可玩的」。
 *
 * 2026-12-01 · 第一性原理收口：站点只留两个游戏（墨潮、稿子大亨），其余十台连同
 * 「小游戏」分区一起撤掉。理由不是"少即是多"这种口号，而是：一个只有两款游戏的门面，
 * 再摆 4×3 的货架，就等于用十二个格子讲两件事 —— 密度是假的，注意力被摊薄。
 * 现在两款各占半屏：墨潮走弹层（一局一命，键盘/触摸都有），稿子大亨走整页（没有局）。
 *
 * 结构写在这里，样式在 hall.css，交互在 engine.ts。
 */
export default function Hall() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => attachHall(), []);

  return (
    <div className="hall-root" ref={root}>
      <header className="bar">
        <a className="brand" href="#top" aria-label="作品目录">
          <span className="brand-box">目录</span>
        </a>
        <nav className="bar-nav tx-tabs" role="tablist" aria-label="页面分区">
          <a className="tx-tab" role="tab" id="tab-download" data-tab="download" href="#download" aria-controls="download" aria-selected="true">
            应用 <b className="tx-tab__badge">2</b>
          </a>
          <a className="tx-tab" role="tab" id="tab-momo" data-tab="momo" href="#momo" aria-controls="momo" aria-selected="false">
            墨墨 <b className="tx-tab__badge">2</b>
          </a>
        </nav>
        <button className="tx-btn sfx" id="sfxBtn" type="button" aria-pressed="true" title="音效已开 · 点关">
          <span className="sfx-ico" aria-hidden="true">♪</span>
          <span className="sfx-txt">音效</span>
        </button>
      </header>

      <main className="hall" id="top">
        <section className="apps zone is-on" id="download" data-zone="download" role="tabpanel" aria-labelledby="tab-download">
          <div className="zone-head">
            <span className="kicker">01 / 应用</span>
            <h1 className="zone-title">应用</h1>
            <p className="zone-note">Windows / Android · 双击安装 · 免注册</p>
          </div>

          <div className="apps-grid">
            <article className="app-card app-txxt">
              <div className="app-top">
                <span className="app-kicker">写作 · WINDOWS / ANDROID</span>
                <h3 className="app-name">TxxT</h3>
              </div>
              <p className="app-line">中文长篇写作，稿子存在本地文件夹。</p>
              <div className="app-facts">
                <span className="tx-tag tx-tag--mono">本地</span>
                <span className="tx-tag tx-tag--mono">免注册</span>
              </div>
              <div className="app-actions">
                <a className="tx-ticket" href={DESKTOP_DOWNLOAD} download>
                  <span className="tx-ticket__label">Windows · EXE</span>
                  <b className="tx-ticket__ver">v1.4.9 · 81 MB ↓</b>
                </a>
                <a className="tx-ticket tx-ticket--yellow" href={ANDROID_DOWNLOAD} download>
                  <span className="tx-ticket__label">Android · APK</span>
                  <b className="tx-ticket__ver">v1.2.2 · 21.6 MB ↓</b>
                </a>
              </div>
            </article>

            <article className="app-card app-toolbox">
              <div className="app-top">
                <span className="app-kicker">独立工具 · WINDOWS</span>
                <h3 className="app-name">工具箱</h3>
              </div>
              <p className="app-line">音频录音棚 · 像素工厂 · 文稿工坊（完整 Markdown 编辑器）</p>
              <div className="app-facts">
                <span className="tx-tag tx-tag--mono">3 个工具</span>
                <span className="tx-tag tx-tag--mono">双击安装</span>
              </div>
              <div className="app-actions">
                <a className="tx-ticket tx-ticket--blue" href={TOOLBOX_DOWNLOAD} download>
                  <span className="tx-ticket__label">Windows · EXE</span>
                  <b className="tx-ticket__ver">v0.1.3 · 243 MB ↓</b>
                </a>
              </div>
            </article>
          </div>

          {/* 卡下面这一条回答的是「下完怎么办」—— 下载页真正的第二个问题。
              没有它，两块卡撑不满一屏，剩下就是一整片空纸。 */}
          <ol className="install">
            <li className="install-step">
              <b>01</b>
              <span className="install-title">下载</span>
              <span className="install-desc">Windows 点 EXE，安卓点 APK，两个按钮都在卡里，不按设备隐藏。</span>
            </li>
            <li className="install-step">
              <b>02</b>
              <span className="install-title">安装</span>
              <span className="install-desc">EXE 双击装；APK 先在系统里允许「安装未知应用」，再点安装包。</span>
            </li>
            <li className="install-step">
              <b>03</b>
              <span className="install-title">开写</span>
              <span className="install-desc">首次启动选一个本地文件夹当稿库 —— 不注册、不上传、断网也能写。</span>
            </li>
          </ol>
        </section>

        {/* 02 / 墨墨：留下来的两款不是同一物种 ——
            墨潮有局（一局一命，输了重开），稿子大亨没有局（关掉网页还在长）。
            正因为不是同一物种，才不放进同一个壳里：前者开弹层，后者开整页。 */}
        <section className="momo zone" id="momo" data-zone="momo" role="tabpanel" aria-labelledby="tab-momo">
          <div className="zone-head">
            <span className="kicker">02 / 墨墨</span>
            <h2 className="zone-title">墨墨</h2>
            <p className="zone-note">两款 · 一局一命，或者一直长下去 · 存档在你本机</p>
          </div>

          <div className="momo-grid">
            <article className="momo-card">
              <div className="momo-art art-rogue" aria-hidden="true">
                <span className="mrg-field">
                  <i className="mrg-arena" />
                  <i className="mrg-pulse" />
                  <i className="mrg-ink mrg-a" />
                  <i className="mrg-ink mrg-b" />
                  <i className="mrg-ink mrg-c" />
                  <i className="mrg-ink mrg-d" />
                  <i className="mrg-ink mrg-e" />
                  <b className="mrg-self" />
                  <em className="mrg-ring" />
                </span>
                <em className="mrg-keep">活多久算多久</em>
              </div>
              <div className="momo-body">
                <div className="app-top">
                  <span className="app-kicker">无尽 · 肉鸽</span>
                  <h3 className="app-name">墨潮</h3>
                </div>
                <p className="app-line">十二把武器、五个角色、五只 Boss。武器自动出手，你只管走位、选升级，活到下一个 Boss。</p>
                <div className="app-facts">
                  <span className="tx-tag tx-tag--mono">一局一命</span>
                  <span className="tx-tag tx-tag--mono">自动出手</span>
                  <span className="tx-tag tx-tag--mono">存档在本地</span>
                </div>
                <button className="tx-btn tx-btn--primary tx-btn--l tx-btn--block momo-play" type="button" data-game="rogue">
                  <span>开一局</span>
                  <i aria-hidden="true">▶</i>
                </button>
              </div>
            </article>

            <article className="momo-card">
              <div className="momo-art art-write" aria-hidden="true">
                <span className="aw-sheet"><i /><i /><i /></span>
                <span className="aw-nib" />
                <em className="momo-float">+320 稿费</em>
                <em className="momo-float alt">+8 粉丝</em>
              </div>
              <div className="momo-body">
                <div className="app-top">
                  <span className="app-kicker">写字投稿 · 没有局</span>
                  <h3 className="app-name">稿子大亨</h3>
                </div>
                <p className="app-line">一个字一个字把稿子写满，投出去换稿费。稿费雇写手，粉丝替你赚阅读量。</p>
                <div className="app-facts">
                  <span className="tx-tag tx-tag--mono">点击起家</span>
                  <span className="tx-tag tx-tag--mono">粉丝滚雪球</span>
                  <span className="tx-tag tx-tag--mono">离线也涨</span>
                </div>
                <a className="tx-btn tx-btn--primary tx-btn--l tx-btn--block momo-play" href="/idle/paper/">
                  <span>开始玩</span>
                  <i aria-hidden="true">→</i>
                </a>
              </div>
            </article>
          </div>
        </section>
      </main>

      {/* 墨潮的弹层：整块屏幕交给它，机台外壳只负责「名字 / 键位提示 / 重开 / 关掉」。 */}
      <div className="modal" id="modal" role="dialog" aria-modal="true" aria-hidden="true" aria-label="墨潮">
        <div className="veil" data-close />
        <div className="machine">
          <div className="machine-top">
            <span className="m-name" id="mName">
              墨潮
            </span>
            <span className="m-tag" id="mTag">
              无尽 · 肉鸽 · 自动出手
            </span>
            <div className="m-tools">
              <span className="m-hint" id="mHint">
                WASD 走位 · 空格 冲刺 · P 暂停
              </span>
              <button className="tx-btn m-btn" type="button" id="mReplay" aria-label="重开一局" title="重开一局">
                <i>↻</i>
                <span>重开一局</span>
              </button>
              <button className="tx-icon-btn m-close" type="button" data-close aria-label="关掉墨潮">
                ✕
              </button>
            </div>
          </div>

          <div className="machine-body">
            <section className="pane pane-rogue is-on" id="pane-rogue">
              <div id="rogueRoot" />
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
