---
title: 竞赛题解 04｜bi0sCTF 2026 Last_Voyage
date: 2026-12-16 00:00:00
updated: 2026-12-16 00:00:00
abbrlink: last-voyage
blog_id: 17
description: bi0sCTF 2026 Hardware 方向的一道题，个人很喜欢这道题的设计，单独拿出来写一篇 WP。
categories: 竞赛
tags:
  - CTF
  - Hardware
  - Misc
knowledge:
  - CTF
  - Misc
  - 无线电
  - CCSDS
  - ASN.1
  - PBKDF2
  - AES-GCM
---
# Intro

bi0sCTF 2026 Hardware 方向的一道题，个人很喜欢这道题的设计，单独拿出来写一篇 WP。

<p>卫星信号解调、遥测数据包分析、ASN.1 编码解析，最终还原出一段经过 AES-256-GCM 加密的消息......料堆得确实猛啊，给很少接触无线电的 Colin 上了一课，那就借这题扩充下知识面叭。</p>

*感谢 6.3Astra 大人，帮助我赛后重新尝试手动拆包的解法，全程无需编写 Python 脚本，好神奇呀。*

在下文中，本人的解题记录以正文形式呈现。

> 在下文中，赛后借助 AI 补充的知识以引用形式呈现。

<!-- more -->

# 题目描述

[bi0sCTF 2026](https://ctf.bi0s.in/) · Hardware · Spartan

<p>The mission succeeded, but the crew exhausted its fuel reserves and became stranded in deep space. Months passed, and hope of rescue began to fade. Suddenly, an unidentified spacecraft appeared nearby. The crew intercepted a transmission from the mysterious vessel, but its contents were fragmented and unreadable. Reconstruct the transmission and uncover the hidden message revealing the spacecraft's identity and intentions.</p>

{% hideToggle 中文翻译 %}

任务顺利完成，但船上的燃料储备已经耗尽，船员们被困在深空中。几个月过去了，获救的希望越来越渺茫。

突然，一艘身份不明的飞船出现在附近。船员们截获了来自这艘神秘飞船的一段通信信号，但内容支离破碎，无法解读。

请还原这段信号，找出其中隐藏的消息，查明这艘飞船的身份和来意。

{% endhideToggle %}

附件 last_voyage.wav（172 MiB） · [比赛原题](https://ctf.bi0s.in/challenge/10)

# 1. 无线电信号分析

## 1.1 WAV 文件结构

附件只有一个 WAV 文件，没发现常规的音频隐写信息。结合题目给的背景，可以考虑无线电。

用 010 Editor 打开，fmt 块显示双声道、16 bit、288 kHz。比较特别的是，data 前面还有一个 auxi 块。

![010 Editor 中的 auxi 块](images/blog17/auxi.png)

搜索 WAV auxi，找到 [SpectraVue 用户手册第 64 页](https://www.moetronix.com/files/spectravue.pdf#page=64)，里面记录了接收机的相关参数。

![SpectraVue 手册中的 AUXINFO 结构节选](images/blog17/spectravue.png)

auxi 位于 0x24，跳过块名、长度（各 4 字节）和两个 SYSTEMTIME（各 16 字节），0x4C 处就是 CenterFreq。

从红框里的 E0 开始，按小端序读 E0 2F 38 08，Inspector 里无符号整型的值为 137900000，说明这段信号是在 137.9 MHz 录下来的。

## 1.2 I/Q 采样

> 这里补充一点 WAV 里两个频率的关系。137.9 MHz 是接收机调谐的中心频率，288 kHz 是采样率。
>
> 以 137.9 MHz 为原点，137.88 MHz 和 137.92 MHz 分别偏了 −20 kHz 和 +20 kHz。画在复平面上，可以想象成两个转速相同、方向相反的点。
>
> 赛后调研了一下， [PySDR 里的动图](https://pysdr.org/content/sampling.html) 挺直观的。只看横轴上的投影，两条余弦曲线可以完全重合，如果我们连同纵坐标一起记录，就能区分旋转方向。
>
> 这俩坐标分别是 I 和 Q，合起来写成 z = I + jQ。用双声道 WAV 保存，每个声道占 16 bit，每秒记录 288000 对 I/Q。
>
> 补一张频谱图叭，横轴的 0 对应 137.9 MHz。
>
> ![附件的 I/Q 平均功率谱](images/blog17/spectrum.png)

## 1.3 Meteor 卫星与 LRPT

比赛时直接搜索 137.9 MHz，找到了[一篇接收 Meteor M2-4 气象卫星信号的文章](https://gdamdam.github.io/meteor-satellite-reception/meteor-m2-4-2026-09-23.html)。作者用 SatDump 的 METEOR M2-x LRPT 72k 解出了卫星云图，频率也吻合，那我们不妨开动脑筋，尝试用同样的方法处理附件。

> LRPT 即低速图像传输。SatDump 里有 72k 和 80k 两个选项，前者每秒传 72000 个符号，按附件的采样率算，每个符号正好采 4 个点。80k 则是 3.6 个，考虑到解调器可以重采样，整除只能作参考。
>
> 赛后对照 [SatDump 的配置](https://github.com/SatDump/SatDump/blob/1.2.2/pipelines/Meteor-M.json#L121-L183)，OQPSK 调制，滚降系数 α 为 0.5。按带宽 B = (1 + α) × 符号率估算，72k 对应 108 kHz，和上图两条虚线的间距吻合。

## 1.4 SatDump 解调

[SatDump 1.2.2](https://github.com/SatDump/SatDump/releases/tag/1.2.2) → Offline processing，选 72k，Input Level 选 baseband。打开 WAV 会自动识别出 cs16 和 288 ksps。

有一点和原文不同。作者的接收机调在 137.5 MHz，需要移频 −400 kHz。本题中心频率就是 137.9 MHz，Frequency Shift 留 0，直接 Start！

# 2. 星图分析

打开输出目录下的 MSU-MR-2.png，得到一张星图。

![解调得到的星图](images/blog17/star.png)

右下角 KEY = I+II+III，图中间还有个 IDX。所有数字都在 1 到 24 之间，脑洞一点，猜测可以按英文字母表映射。从各自的 SEQ 标记出发，沿线读数。

```text
I    1 12 24 14 19 20 6 10 1   ALXNSTFJA
II   3 21 24                   CUX
III  19 13 10                  SMJ
```

按 I、II、III 的顺序拼接得到 ALXNSTFJACUXSMJ，估计是后面要用的口令。

图里反复出现 ORION-7，有点意义不明，但是应该和故事背景有关。回看 SatDump 输出的 `meteor_m2-x_lrpt.cadu`，里面保留了解调得到的数据帧。用 010 按文本搜索 ORION-7，果然找到了四处相同的明文。

![在 CADU 中搜索 ORION-7](images/blog17/orion.png)

```text
ORION-7|LAST-VOYAGE|V3.1|APID=70
```

# 3. CCSDS 数据包分析

## 3.1 空间包结构

搜 satellite APID，查到 [CCSDS 空间包协议](https://ccsds.org/Pubs/133x0b2e2.pdf#page=32)。一帧能装多个包，一个包也可以跨帧。每个包都有 6 字节主包头，里面的 APID 用来标识应用进程。

![CCSDS 空间包主包头](images/blog17/ccsds.png)

## 3.2 手动拆包

明文末尾写着 APID=70，我最初的想法是找出这段明文所属的包，看看同一个包里还有哪些数据。

假设这段明文就在 70 号包的数据区里，主包头应该在 ORION-7 之前。看上图，前两个字节的低 11 位是 APID。70 转成十六进制为 0x46，因此第二个字节是 46，前一个字节的低三位是 000。

在 010 里定位到第一处 ORION-7 的 O（0x3567），搜索类型切到 Hex，往地址减小的方向搜 46。

![010 Editor 反向查找，蓝色 A5 46 是第一次命中，黄色是 0x34A1 的六字节主包头](images/blog17/header70.png)

第一次搜到的是蓝色的 A5 46，A5 的低三位为 101，排除。继续往前，在 0x34A1 找到 08 46。按主包头的格式拆开黄色的 6 个字节。

```text
08 46   000 | 0 | 1 | 00001000110
C0 2A    11 | 00000000101010
00 3D   0000000000111101
```

按大端序读，第一行是版本 0、遥测包、有副包头、APID 70。第二行前两位 11 表示独立成包，后 14 位是序号 42。

最后两个字节存的是数据区长度减一，0x3D + 1 = 62 字节。算上主包头，下一包的起始地址应为 0x34A1 + 6 + 62 = 0x34E5。

算到这里才发现，70 号包在 0x34E4 就结束了，根本没有包含 0x3567 处的明文。

## 3.3 数据包重组

跳到 0x34E5，读到 00 47 40 00 00 34，APID 变成了 71。

40 00 的最高两位是分段标志。01 表示首段，00 为续段，10 为末段。这一段的数据区长 0x34 + 1 = 53 字节，下一包从 0x3520 开始。依次往后读，分段标志为 01、00、10，序号也从 0 递增到了 2。

![010 Editor 中 APID 71 的三段，黄色为主包头，青色为需要复制的数据区](images/blog17/record71.png)

对照右侧的字符栏，ORION-7 落在第三段。也就是说，写着 APID=70 的这段明文实际存放在 71 号包里。另三处明文附近也是同样的排列。

图中用 010 的书签标出了主包头（黄色）和数据区（青色）。去掉每段的 6 字节主包头，只拼接数据区。

依旧 Ctrl+Shift+A，选 Hex，依次填入下表的 Start 和 Size，每次将选中的内容追加到同一个新文件末尾。

| 分段 | 包头地址 | Start | Size |
|---|---|---|---|
| 首段 | 34E5 | 34EB | 35 |
| 续段 | 3520 | 3526 | 35 |
| 末段 | 355B | 3561 | 33 |

保存为 record.bin，大小应为 157 字节。

{% hideToggle 通过 First Header Pointer 定位包头 %}

> 从 ORION-7 向前找同步标记 1A CF FC 1D，本帧起点在 0x3400。
>
> 按 SatDump 的解析顺序，跳过 4 字节同步标记、6 字节帧头和 2 字节插入区，读到 00 93。
>
> 低 11 位是 [First Header Pointer](https://ccsds.org/Pubs/732x0b4.pdf#page=66)，即首个新包头相对包区起点的偏移。0x340E + 0x93 = 0x34A1，与上文一致。

{% endhideToggle %}

{% hideToggle 比赛时的解法 · CCSDSPy %}

先去掉外层帧结构、重组跨帧包，再用 CCSDSPy 按 APID 分流。直接对 .cadu 执行 split 会分错。

5000 个包分成 5 个文件。多文件搜索 ORION-7，四次都命中 apid00071.tlm，取前三个包的数据区拼接即可。

{% endhideToggle %}

# 4. ASN.1 编码分析

## 4.1 ASN.1 与 DER

四处明文后都跟着这组数。

```text
A1 0B 30 09 02 01 46 02 01 15 02 01 27
```

这里在 AI 的提示下尝试按 ASN.1 解析。

> ASN.1 用来描述数据结构，DER 是它的一种编码规则，按类型、长度、值来读。
>
> 比如 02 01 46，02 表示整数，01 表示值占一字节，46 即十进制 70。三个整数共 9 字节，对应 30 09 这个 SEQUENCE，加上自身的两字节头，正好又是 A1 0B 里的 11 字节。

用 [The X](https://the-x.cn/encodings/Asn1.aspx) 解码，得到 70、21、39。

![ASN.1 解码结果](images/blog17/ints.png)

再看 record.bin 开头的 30 81 9A。81 表示接下来用一字节记录长度，0x9A + 3 = 157，与文件大小一致。

## 4.2 解析加密参数

执行 `certutil -asn .\record.bin`，根据 OID（对象标识符）可以认出 PBES2 下的两个算法。

```text
1.2.840.113549.1.5.12     PBKDF2
2.16.840.1.101.3.4.1.46   AES-256-GCM
```

前者用于派生密钥，后者用于解密。

# 5. 解密

## 5.1 密文提取

前面解出的三个整数里，70 应该对应 APID。回到 70 号包，数据区共 62 字节，末尾两个字节是 00，剩下的 60 字节恰好等于 21 + 39。这里稍微开了点脑洞，尝试把 21 和 39 理解为偏移和长度。

从包头后的 0x34A7 往后跳 21 字节到 0x34BC，取 39 字节。010 里选 Hex，填 Start = 34BC，Size = 27。

![010 Editor 中黄色为 APID 70 的主包头，蓝色为 0x34BC 至 0x34E2 的 39 字节](images/blog17/sealed70.png)

蓝色选区跳过了前面的 O7V3 等字段。对比另外三组，这 39 字节完全相同，存成 sealed.bin。

## 5.2 PBKDF2

对照 [RFC 8018](https://www.rfc-editor.org/rfc/rfc8018.html#appendix-A.2)，从 record.bin 的 0x22 开始依次读参数。在 [CyberChef](https://gchq.github.io/CyberChef/) 选择 Derive PBKDF2 key。

| 字段 | 取值 |
|---|---|
| Passphrase（UTF8）| ALXNSTFJACUXSMJ |
| Salt（Hex）| 93493cfc0a15ee80<wbr>b073fbba232816f4 |
| Iterations | 0x0927C0 = 600000 |
| Key size | 0x20 字节，即 256 bit |
| Hashing function | SHA256（对应 HMAC-SHA256） |

Salt 在偏移 0x26，共 16 字节。前 15 字节在首段，最后的 F4 在续段，直接读 CADU 会把包头读进来。

派生出 32 字节密钥。

```text
8db1e22d7708c6b5b5ddb2399320f372357e4f14b022193044a0ec4d33c6e62b
```

## 5.3 AES-256-GCM

record.bin 中的 GCM 参数给出 12 字节 IV（0x5D），0x6B 处的 10 表示标签长 16 字节。尝试将 sealed.bin 拆成前 23 字节密文和后 16 字节 Tag。

CyberChef 新开 AES Decrypt，Mode 选 GCM，Key 填上一步的密钥，以下均选 Hex，输出 Raw。

```text
IV      031e041cc61ef6d6db6fc043
Input   7f8c83dd14583a386b414b1fcdc5c7cf11e618627e4cb9
Tag     e0cb57b62484e3a546777159acc3af1c
```

AAD 留空，认证失败。

GCM 还可以认证一段无需加密的明文，比如消息头。record.bin 的 0x70 处恰好单独存了 32 字节，正是最开始搜到的那句话。原样填进 AAD，选 UTF8。

```text
ORION-7|LAST-VOYAGE|V3.1|APID=70
```

认证通过，得到 Flag。

![CyberChef 解密结果](images/blog17/gcm.png)

`bi0sctf{r37urn_t0_er1d}`

另附 [NxT_CTFs 同题 WP](https://happycppd.github.io/NxTWebsite/writeups/last-voyage.html)
