var Gt=Object.defineProperty;var d=(S,D)=>Gt(S,"name",{value:D,configurable:!0});const CHARACTERS={shiyu:{name:"林诗雨",color:"#a8c5e8",accent:"#6a8ec0"},xiazhi:{name:"夏织",color:"#f0b878",accent:"#d89048"},sunian:{name:"苏念",color:"#c8a8e0",accent:"#9070c0"},shen:{name:"沈屿",color:"#b8c8d0",accent:"#88a0b0"},teacher:{name:"班主任",color:"#c0c0a8",accent:"#909078"},senior:{name:"学姐",color:"#d8d8a8",accent:"#a8a878"},mystery:{name:"???",color:"#d8d8d8",accent:"#a0a0a0"}},PORTRAITS={shiyu:`<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sy_hair" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3a3452"/><stop offset="0.55" stop-color="#262138"/><stop offset="1" stop-color="#151022"/>
      </linearGradient>
      <linearGradient id="sy_hair2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#5a5478" stop-opacity="0.55"/><stop offset="1" stop-color="#262138" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="sy_face" cx="0.5" cy="0.42" r="0.75">
        <stop offset="0" stop-color="#fdeade"/><stop offset="0.8" stop-color="#f6dccb"/><stop offset="1" stop-color="#eec9b4"/>
      </radialGradient>
      <linearGradient id="sy_iris" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#7fa8d8"/><stop offset="0.6" stop-color="#4a6ea8"/><stop offset="1" stop-color="#2a3f68"/>
      </linearGradient>
      <linearGradient id="sy_uniform" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#33415e"/><stop offset="1" stop-color="#1f2940"/>
      </linearGradient>
    </defs>
    <!-- 后发 -->
    <path d="M56,110 C50,52 88,26 120,26 C152,26 190,52 184,110 C182,150 188,196 194,246 L178,246 C176,206 172,170 170,150 L70,150 C68,170 64,206 62,246 L46,246 C52,196 58,150 56,110 Z" fill="url(#sy_hair)"/>
    <path d="M56,110 C52,60 88,28 120,28 C152,28 188,60 184,110 L184,140 L56,140 Z" fill="url(#sy_hair2)"/>
    <!-- 颈 -->
    <path d="M106,140 L134,140 L134,168 C134,178 106,178 106,168 Z" fill="#eec9b4"/>
    <path d="M106,146 C114,152 126,152 134,146 L134,158 C126,164 114,164 106,158 Z" fill="#dfb49c" opacity="0.7"/>
    <!-- 身体：校服 -->
    <path d="M120,160 C158,160 196,190 202,250 L206,360 L34,360 L38,250 C44,190 82,160 120,160 Z" fill="url(#sy_uniform)"/>
    <!-- 白衬衫领 -->
    <path d="M100,158 L120,186 L140,158 C134,150 106,150 100,158 Z" fill="#f4f6f8"/>
    <path d="M100,158 L120,186 L108,192 L92,166 Z" fill="#e2e6ea"/>
    <path d="M140,158 L120,186 L132,192 L148,166 Z" fill="#e2e6ea"/>
    <!-- 水色领结 -->
    <path d="M120,190 L104,182 L104,202 Z" fill="#a8c5e8"/>
    <path d="M120,190 L136,182 L136,202 Z" fill="#a8c5e8"/>
    <circle cx="120" cy="192" r="5" fill="#6a8ec0"/>
    <!-- 外套衣襟与褶皱 -->
    <path d="M96,176 C86,196 80,232 78,262 L64,262 C66,224 76,192 88,172 Z" fill="#1a2236" opacity="0.8"/>
    <path d="M144,176 C154,196 160,232 162,262 L176,262 C174,224 164,192 152,172 Z" fill="#1a2236" opacity="0.8"/>
    <path d="M60,290 L180,290" stroke="#16203a" stroke-width="2" opacity="0.5"/>
    <path d="M52,318 L188,318" stroke="#16203a" stroke-width="2" opacity="0.4"/>
    <!-- 脸 -->
    <path d="M120,44 C150,44 166,66 166,94 C166,120 152,146 120,150 C88,146 74,120 74,94 C74,66 90,44 120,44 Z" fill="url(#sy_face)"/>
    <!-- 耳 -->
    <ellipse cx="75" cy="104" rx="7" ry="10" fill="#f0d2bc"/>
    <ellipse cx="165" cy="104" rx="7" ry="10" fill="#f0d2bc"/>
    <!-- 刘海 -->
    <path d="M120,28 C86,28 68,54 70,88 C70,96 72,102 74,108 C78,92 84,80 92,74 C88,88 88,98 90,106 C96,90 104,78 114,72 C110,84 110,94 112,102 C120,86 130,76 142,70 C140,82 142,92 146,100 C152,86 158,78 166,76 C170,88 170,100 168,110 C172,100 174,92 172,84 C170,52 152,28 120,28 Z" fill="url(#sy_hair)"/>
    <!-- 发丝高光 -->
    <path d="M92,38 C80,48 74,64 74,80" stroke="#8a84b0" stroke-width="2" fill="none" opacity="0.5" stroke-linecap="round"/>
    <path d="M148,36 C162,46 168,62 168,78" stroke="#8a84b0" stroke-width="2" fill="none" opacity="0.5" stroke-linecap="round"/>
    <path d="M104,34 C98,40 94,50 92,60" stroke="#6a6490" stroke-width="1.6" fill="none" opacity="0.45" stroke-linecap="round"/>
    <path d="M136,34 C142,40 146,50 148,60" stroke="#6a6490" stroke-width="1.6" fill="none" opacity="0.45" stroke-linecap="round"/>
    <!-- 眉 -->
    <path d="M86,96 C92,92 100,92 106,95" stroke="#3a3450" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M134,95 C140,92 148,92 154,96" stroke="#3a3450" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <!-- 眼 -->
    <path d="M84,104 C88,98 100,98 105,104" stroke="#241f38" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M135,104 C140,98 152,98 156,104" stroke="#241f38" stroke-width="4" fill="none" stroke-linecap="round"/>
    <ellipse cx="94" cy="112" rx="9" ry="10.5" fill="url(#sy_iris)"/>
    <ellipse cx="145" cy="112" rx="9" ry="10.5" fill="url(#sy_iris)"/>
    <circle cx="94" cy="113" r="4" fill="#1a2438"/>
    <circle cx="145" cy="113" r="4" fill="#1a2438"/>
    <circle cx="91" cy="108" r="2.6" fill="#ffffff"/>
    <circle cx="142" cy="108" r="2.6" fill="#ffffff"/>
    <circle cx="97" cy="116" r="1.4" fill="#ffffff" opacity="0.8"/>
    <circle cx="148" cy="116" r="1.4" fill="#ffffff" opacity="0.8"/>
    <path d="M85,118 C89,121 100,121 104,118" stroke="#c8a090" stroke-width="1.4" fill="none" opacity="0.7"/>
    <path d="M136,118 C140,121 151,121 155,118" stroke="#c8a090" stroke-width="1.4" fill="none" opacity="0.7"/>
    <!-- 眼镜 -->
    <rect x="82" y="100" width="25" height="21" rx="10" fill="none" stroke="#8a94a8" stroke-width="2"/>
    <rect x="133" y="100" width="25" height="21" rx="10" fill="none" stroke="#8a94a8" stroke-width="2"/>
    <path d="M107,108 L133,108" stroke="#8a94a8" stroke-width="2"/>
    <path d="M82,106 L76,104 M158,106 L164,104" stroke="#8a94a8" stroke-width="2"/>
    <path d="M85,103 L98,118" stroke="#ffffff" stroke-width="1.6" opacity="0.35"/>
    <path d="M136,103 L149,118" stroke="#ffffff" stroke-width="1.6" opacity="0.35"/>
    <!-- 鼻与嘴 -->
    <path d="M119,124 L121,130 L118,131" stroke="#dfb49c" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M112,138 C116,141 124,141 128,138" stroke="#c87878" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <!-- 腮红 -->
    <ellipse cx="86" cy="126" rx="8" ry="4" fill="#f0a8a0" opacity="0.35"/>
    <ellipse cx="154" cy="126" rx="8" ry="4" fill="#f0a8a0" opacity="0.35"/>
    <!-- 前发侧束（盖在眼镜腿上） -->
    <path d="M70,86 C66,110 68,140 62,168 C72,150 76,120 76,100 Z" fill="url(#sy_hair)"/>
    <path d="M170,86 C174,110 172,140 178,168 C168,150 164,120 164,100 Z" fill="url(#sy_hair)"/>
    <!-- 轮廓光 -->
    <path d="M74,92 C74,66 92,46 118,42" stroke="#c8c4e0" stroke-width="2" fill="none" opacity="0.35" stroke-linecap="round"/>
    <path d="M46,246 C44,220 48,180 56,150" stroke="#9a94c0" stroke-width="1.6" fill="none" opacity="0.3"/>
  </svg>`,xiazhi:`<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="xz_hair" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#a06a38"/><stop offset="0.55" stop-color="#8a5a30"/><stop offset="1" stop-color="#5a3818"/>
      </linearGradient>
      <linearGradient id="xz_hair2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#d88848" stop-opacity="0.5"/><stop offset="1" stop-color="#8a5a30" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="xz_face" cx="0.5" cy="0.42" r="0.75">
        <stop offset="0" stop-color="#ffe8d4"/><stop offset="0.8" stop-color="#f8d4b8"/><stop offset="1" stop-color="#eec2a4"/>
      </radialGradient>
      <linearGradient id="xz_iris" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#e8a058"/><stop offset="0.6" stop-color="#c87838"/><stop offset="1" stop-color="#8a4f20"/>
      </linearGradient>
      <linearGradient id="xz_uniform" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3a4560"/><stop offset="1" stop-color="#232c44"/>
      </linearGradient>
    </defs>
    <!-- 高马尾（左后甩） -->
    <path d="M64,96 C40,110 30,150 36,196 C40,226 52,252 70,266 C60,240 58,208 62,180 C64,160 70,130 78,116 Z" fill="url(#xz_hair)"/>
    <path d="M64,96 C46,112 38,152 44,192" stroke="#d88848" stroke-width="2.4" fill="none" opacity="0.5" stroke-linecap="round"/>
    <!-- 后发 -->
    <path d="M60,104 C56,58 88,28 120,28 C152,28 184,58 180,104 L180,148 C176,158 164,164 156,166 L84,166 C76,164 64,158 60,148 Z" fill="url(#xz_hair)"/>
    <path d="M60,104 C58,64 88,32 120,32 C152,32 182,64 180,104 L180,130 L60,130 Z" fill="url(#xz_hair2)"/>
    <!-- 颈 -->
    <path d="M106,140 L134,140 L134,168 C134,178 106,178 106,168 Z" fill="#eec2a4"/>
    <path d="M106,146 C114,152 126,152 134,146 L134,158 C126,164 114,164 106,158 Z" fill="#dfae92" opacity="0.7"/>
    <!-- 身体：校服外套敞开 + 橙色运动衫 -->
    <path d="M120,160 C158,160 196,190 202,250 L206,360 L34,360 L38,250 C44,190 82,160 120,160 Z" fill="url(#xz_uniform)"/>
    <path d="M120,168 C136,168 152,176 158,190 L142,238 C132,232 108,232 98,238 L82,190 C88,176 104,168 120,168 Z" fill="#f0a858"/>
    <path d="M120,168 L120,232" stroke="#d88848" stroke-width="2"/>
    <!-- 白衬衫领 -->
    <path d="M100,158 L120,186 L140,158 C134,150 106,150 100,158 Z" fill="#f4f6f8"/>
    <path d="M100,158 L120,186 L108,192 L92,166 Z" fill="#e2e6ea"/>
    <path d="M140,158 L120,186 L132,192 L148,166 Z" fill="#e2e6ea"/>
    <!-- 领结 -->
    <path d="M120,190 L106,183 L106,201 Z" fill="#d87050"/>
    <path d="M120,190 L134,183 L134,201 Z" fill="#d87050"/>
    <circle cx="120" cy="192" r="4.5" fill="#a85038"/>
    <!-- 外套衣襟 -->
    <path d="M94,178 C84,198 78,232 76,262 L62,262 C64,224 74,192 86,172 Z" fill="#1a2236" opacity="0.8"/>
    <path d="M146,178 C156,198 162,232 164,262 L178,262 C176,224 166,192 154,172 Z" fill="#1a2236" opacity="0.8"/>
    <path d="M58,292 L182,292" stroke="#182035" stroke-width="2" opacity="0.5"/>
    <!-- 脸 -->
    <path d="M120,44 C150,44 166,66 166,94 C166,120 152,146 120,150 C88,146 74,120 74,94 C74,66 90,44 120,44 Z" fill="url(#xz_face)"/>
    <!-- 耳 -->
    <ellipse cx="75" cy="104" rx="7" ry="10" fill="#f2c8a8"/>
    <ellipse cx="165" cy="104" rx="7" ry="10" fill="#f2c8a8"/>
    <!-- 刘海（斜扫，动感） -->
    <path d="M120,28 C86,28 68,54 70,88 C70,98 73,106 76,112 C80,94 88,80 98,72 C96,86 98,96 102,104 C110,88 120,76 132,70 C130,84 132,94 136,102 C144,88 152,80 160,78 C166,88 168,100 166,110 C172,96 172,84 170,80 C166,50 150,28 120,28 Z" fill="url(#xz_hair)"/>
    <path d="M98,72 C92,82 88,94 87,104" stroke="#e8a868" stroke-width="2" fill="none" opacity="0.55" stroke-linecap="round"/>
    <path d="M132,70 C130,82 131,92 134,100" stroke="#e8a868" stroke-width="2" fill="none" opacity="0.55" stroke-linecap="round"/>
    <!-- 呆毛 -->
    <path d="M118,30 C122,20 132,16 140,20 C132,20 126,24 124,32 Z" fill="url(#xz_hair)"/>
    <!-- 眉（有精神的上挑） -->
    <path d="M86,93 C92,88 100,88 106,92" stroke="#6a4320" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M134,92 C140,88 148,88 154,93" stroke="#6a4320" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <!-- 眼（亮） -->
    <path d="M84,103 C88,96 100,96 105,103" stroke="#3a2412" stroke-width="4.2" fill="none" stroke-linecap="round"/>
    <path d="M135,103 C140,96 152,96 156,103" stroke="#3a2412" stroke-width="4.2" fill="none" stroke-linecap="round"/>
    <ellipse cx="94" cy="112" rx="9.5" ry="11" fill="url(#xz_iris)"/>
    <ellipse cx="145" cy="112" rx="9.5" ry="11" fill="url(#xz_iris)"/>
    <circle cx="94" cy="113" r="4.2" fill="#2a1808"/>
    <circle cx="145" cy="113" r="4.2" fill="#2a1808"/>
    <circle cx="91" cy="107" r="2.8" fill="#ffffff"/>
    <circle cx="142" cy="107" r="2.8" fill="#ffffff"/>
    <circle cx="98" cy="117" r="1.5" fill="#ffffff" opacity="0.85"/>
    <circle cx="149" cy="117" r="1.5" fill="#ffffff" opacity="0.85"/>
    <path d="M85,119 C89,122 100,122 104,119" stroke="#d89878" stroke-width="1.4" fill="none" opacity="0.7"/>
    <path d="M136,119 C140,122 151,122 155,119" stroke="#d89878" stroke-width="1.4" fill="none" opacity="0.7"/>
    <!-- 鼻与嘴（开朗张笑） -->
    <path d="M119,124 L121,130 L118,131" stroke="#dfae92" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M111,136 C114,144 126,144 129,136 C126,139 114,139 111,136 Z" fill="#b85840"/>
    <path d="M111,136 C114,138 126,138 129,136" stroke="#8a4030" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <!-- 腮红（运动红晕，明显） -->
    <ellipse cx="84" cy="125" rx="9" ry="4.5" fill="#f09070" opacity="0.45"/>
    <ellipse cx="156" cy="125" rx="9" ry="4.5" fill="#f09070" opacity="0.45"/>
    <!-- 前发侧束 -->
    <path d="M70,86 C66,110 68,138 62,164 C72,146 76,118 76,98 Z" fill="url(#xz_hair)"/>
    <path d="M170,86 C174,110 172,138 178,164 C168,146 164,118 164,98 Z" fill="url(#xz_hair)"/>
    <!-- 轮廓光 -->
    <path d="M74,92 C74,66 92,46 118,42" stroke="#f8d8b0" stroke-width="2" fill="none" opacity="0.4" stroke-linecap="round"/>
    <path d="M46,246 C44,220 48,180 56,150" stroke="#d88848" stroke-width="1.6" fill="none" opacity="0.35"/>
  </svg>`,sunian:`<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sn_hair" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#c8b8ec"/><stop offset="0.5" stop-color="#a898d8"/><stop offset="1" stop-color="#7a68b0"/>
      </linearGradient>
      <linearGradient id="sn_hair2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#e8e0f8" stop-opacity="0.6"/><stop offset="1" stop-color="#a898d8" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="sn_face" cx="0.5" cy="0.42" r="0.75">
        <stop offset="0" stop-color="#fdeee2"/><stop offset="0.8" stop-color="#f6dccd"/><stop offset="1" stop-color="#ecc8b8"/>
      </radialGradient>
      <linearGradient id="sn_iris" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#b09ae0"/><stop offset="0.6" stop-color="#8a72c8"/><stop offset="1" stop-color="#5a4898"/>
      </linearGradient>
      <linearGradient id="sn_uniform" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#443c60"/><stop offset="1" stop-color="#2c2545"/>
      </linearGradient>
    </defs>
    <!-- 后发（长直发，垂到画面底部） -->
    <path d="M58,104 C52,50 88,26 120,26 C152,26 188,50 182,104 C184,160 190,240 196,360 L164,360 C168,280 170,200 168,152 L72,152 C70,200 72,280 76,360 L44,360 C50,240 56,160 58,104 Z" fill="url(#sn_hair)"/>
    <path d="M58,104 C54,56 88,28 120,28 C152,28 186,56 182,104 L182,136 L58,136 Z" fill="url(#sn_hair2)"/>
    <!-- 发丝 -->
    <path d="M62,120 C60,180 58,260 60,340" stroke="#d8ccf0" stroke-width="1.8" fill="none" opacity="0.4"/>
    <path d="M178,120 C180,180 182,260 180,340" stroke="#d8ccf0" stroke-width="1.8" fill="none" opacity="0.4"/>
    <path d="M70,110 C66,170 66,250 70,330" stroke="#9a8ac8" stroke-width="1.5" fill="none" opacity="0.35"/>
    <!-- 颈 -->
    <path d="M106,140 L134,140 L134,168 C134,178 106,178 106,168 Z" fill="#ecc8b8"/>
    <path d="M106,146 C114,152 126,152 134,146 L134,158 C126,164 114,164 106,158 Z" fill="#dfb4a0" opacity="0.7"/>
    <!-- 身体：校服 + 淡紫开衫 -->
    <path d="M120,160 C158,160 196,190 202,250 L206,360 L34,360 L38,250 C44,190 82,160 120,160 Z" fill="url(#sn_uniform)"/>
    <path d="M88,166 C76,192 68,232 66,268 L76,268 C80,236 88,204 98,182 Z" fill="#8a7ac0" opacity="0.9"/>
    <path d="M152,166 C164,192 172,232 174,268 L164,268 C160,236 152,204 142,182 Z" fill="#8a7ac0" opacity="0.9"/>
    <!-- 白衬衫领 -->
    <path d="M100,158 L120,186 L140,158 C134,150 106,150 100,158 Z" fill="#f4f4f8"/>
    <path d="M100,158 L120,186 L108,192 L92,166 Z" fill="#e4e4ec"/>
    <path d="M140,158 L120,186 L132,192 L148,166 Z" fill="#e4e4ec"/>
    <!-- 紫色细领结 -->
    <path d="M120,190 L107,183 L107,200 Z" fill="#a898d8"/>
    <path d="M120,190 L133,183 L133,200 Z" fill="#a898d8"/>
    <circle cx="120" cy="191" r="4" fill="#7a68b0"/>
    <!-- 衣褶 -->
    <path d="M60,295 L180,295" stroke="#241d3a" stroke-width="2" opacity="0.5"/>
    <!-- 脸 -->
    <path d="M120,44 C150,44 166,66 166,94 C166,120 152,146 120,150 C88,146 74,120 74,94 C74,66 90,44 120,44 Z" fill="url(#sn_face)"/>
    <!-- 耳（右耳后别画笔） -->
    <ellipse cx="75" cy="104" rx="7" ry="10" fill="#f0d2be"/>
    <ellipse cx="165" cy="104" rx="7" ry="10" fill="#f0d2be"/>
    <path d="M168,100 L182,64 L186,66 L172,102 Z" fill="#c8a060"/>
    <path d="M181,62 L186,64 L184,70 Z" fill="#7a68a8"/>
    <!-- 刘海（中分微垂） -->
    <path d="M120,28 C86,28 68,54 70,88 C70,98 72,106 75,112 C78,94 84,82 92,76 C90,88 91,98 94,106 C100,92 108,80 118,74 C116,86 117,96 120,104 C126,88 134,78 146,72 C145,84 147,94 150,102 C156,90 162,82 168,78 C172,90 172,100 169,110 C173,100 174,92 172,84 C170,52 152,28 120,28 Z" fill="url(#sn_hair)"/>
    <path d="M92,76 C86,86 82,98 81,108" stroke="#e0d4f5" stroke-width="2" fill="none" opacity="0.5" stroke-linecap="round"/>
    <path d="M146,72 C144,84 145,94 148,102" stroke="#e0d4f5" stroke-width="2" fill="none" opacity="0.5" stroke-linecap="round"/>
    <!-- 眉（细，微蹙） -->
    <path d="M86,95 C92,91 100,91 106,94" stroke="#6a5a90" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <path d="M134,94 C140,91 148,91 154,95" stroke="#6a5a90" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <!-- 眼（安静，上睑平直） -->
    <path d="M84,106 C89,101 100,101 105,106" stroke="#2c2444" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M135,106 C140,101 151,101 156,106" stroke="#2c2444" stroke-width="4" fill="none" stroke-linecap="round"/>
    <ellipse cx="94" cy="113" rx="9" ry="10.5" fill="url(#sn_iris)"/>
    <ellipse cx="145" cy="113" rx="9" ry="10.5" fill="url(#sn_iris)"/>
    <circle cx="94" cy="114" r="4" fill="#241c40"/>
    <circle cx="145" cy="114" r="4" fill="#241c40"/>
    <circle cx="91" cy="109" r="2.5" fill="#ffffff" opacity="0.9"/>
    <circle cx="142" cy="109" r="2.5" fill="#ffffff" opacity="0.9"/>
    <circle cx="97" cy="117" r="1.3" fill="#ffffff" opacity="0.7"/>
    <circle cx="148" cy="117" r="1.3" fill="#ffffff" opacity="0.7"/>
    <!-- 上睑影（安静感） -->
    <path d="M85,104 C90,100 100,100 104,104" stroke="#c8b8e0" stroke-width="2" fill="none" opacity="0.5"/>
    <path d="M136,104 C141,100 151,100 155,104" stroke="#c8b8e0" stroke-width="2" fill="none" opacity="0.5"/>
    <path d="M85,119 C89,122 100,122 104,119" stroke="#c8a094" stroke-width="1.4" fill="none" opacity="0.7"/>
    <path d="M136,119 C140,122 151,122 155,119" stroke="#c8a094" stroke-width="1.4" fill="none" opacity="0.7"/>
    <!-- 鼻与嘴（抿嘴，安静） -->
    <path d="M119,124 L121,130 L118,131" stroke="#dfb4a0" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M113,139 C117,141 123,141 127,139" stroke="#b87878" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <!-- 腮红（淡） -->
    <ellipse cx="86" cy="126" rx="8" ry="4" fill="#e8a0a8" opacity="0.3"/>
    <ellipse cx="154" cy="126" rx="8" ry="4" fill="#e8a0a8" opacity="0.3"/>
    <!-- 前发侧束（垂到胸前） -->
    <path d="M70,86 C66,116 68,150 60,182 C72,160 76,124 76,98 Z" fill="url(#sn_hair)"/>
    <path d="M170,86 C174,116 172,150 180,182 C168,160 164,124 164,98 Z" fill="url(#sn_hair)"/>
    <!-- 轮廓光 -->
    <path d="M74,92 C74,66 92,46 118,42" stroke="#efeaff" stroke-width="2" fill="none" opacity="0.4" stroke-linecap="round"/>
    <path d="M44,360 C46,300 52,240 56,200" stroke="#c8b8e8" stroke-width="1.6" fill="none" opacity="0.35"/>
  </svg>`,shen:`<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sh_hair" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#4a4038"/><stop offset="0.55" stop-color="#38302a"/><stop offset="1" stop-color="#241e1a"/>
      </linearGradient>
      <linearGradient id="sh_hair2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#7a6c5c" stop-opacity="0.45"/><stop offset="1" stop-color="#38302a" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="sh_face" cx="0.5" cy="0.42" r="0.75">
        <stop offset="0" stop-color="#fce8d8"/><stop offset="0.8" stop-color="#f4d8c2"/><stop offset="1" stop-color="#e8c4ac"/>
      </radialGradient>
      <linearGradient id="sh_iris" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#8a9ab0"/><stop offset="0.6" stop-color="#5a6a88"/><stop offset="1" stop-color="#38445e"/>
      </linearGradient>
      <linearGradient id="sh_cardigan" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#4a5060"/><stop offset="1" stop-color="#2e3442"/>
      </linearGradient>
    </defs>
    <!-- 后发（短发） -->
    <path d="M62,100 C58,56 88,30 120,30 C152,30 182,56 178,100 C177,116 174,128 170,136 L70,136 C66,128 63,116 62,100 Z" fill="url(#sh_hair)"/>
    <path d="M62,100 C60,62 88,34 120,34 C152,34 180,62 178,100 L178,120 L62,120 Z" fill="url(#sh_hair2)"/>
    <!-- 颈 -->
    <path d="M106,142 L134,142 L134,170 C134,180 106,180 106,170 Z" fill="#e8c4ac"/>
    <path d="M106,148 C114,154 126,154 134,148 L134,160 C126,166 114,166 106,160 Z" fill="#d8ac94" opacity="0.7"/>
    <!-- 身体：深色开衫为底 -->
    <path d="M120,162 C158,162 196,192 202,252 L206,360 L34,360 L38,252 C44,192 82,162 120,162 Z" fill="url(#sh_cardigan)"/>
    <!-- 白衬衫中襟（V 领下露出的前襟） -->
    <path d="M100,162 L120,190 L140,162 C146,200 148,290 146,360 L94,360 C92,290 94,200 100,162 Z" fill="#f0eee8"/>
    <path d="M112,206 L112,356 M128,206 L128,356" stroke="#d8d4c8" stroke-width="1.6"/>
    <!-- 开衫翻边（沿中襟两侧） -->
    <path d="M100,162 C92,210 90,290 92,360 L104,360 C102,290 104,210 110,176 Z" fill="#3c4250"/>
    <path d="M140,162 C148,210 150,290 148,360 L136,360 C138,290 136,210 130,176 Z" fill="#3c4250"/>
    <!-- 衬衫领 -->
    <path d="M100,160 L120,188 L140,160 C134,152 106,152 100,160 Z" fill="#ffffff"/>
    <path d="M100,160 L120,188 L108,194 L92,168 Z" fill="#e4e2da"/>
    <path d="M140,160 L120,188 L132,194 L148,168 Z" fill="#e4e2da"/>
    <!-- 开衫肩线 -->
    <path d="M84,176 C96,166 144,166 156,176" stroke="#3c4250" stroke-width="3" fill="none"/>
    <!-- 脸（下颌稍宽） -->
    <path d="M120,44 C151,44 167,66 167,94 C167,122 152,148 120,152 C88,148 73,122 73,94 C73,66 89,44 120,44 Z" fill="url(#sh_face)"/>
    <!-- 耳 -->
    <ellipse cx="74" cy="104" rx="7" ry="10" fill="#f0d0b8"/>
    <ellipse cx="166" cy="104" rx="7" ry="10" fill="#f0d0b8"/>
    <!-- 碎刘海 -->
    <path d="M120,30 C86,30 68,56 70,90 C70,98 72,104 75,110 C80,94 86,82 94,76 C92,88 93,98 96,106 C102,90 110,78 120,72 C118,84 119,94 122,102 C128,88 136,78 148,72 C147,84 149,94 153,102 C158,90 163,82 167,80 C171,90 171,100 168,110 C173,100 174,92 172,84 C170,54 152,30 120,30 Z" fill="url(#sh_hair)"/>
    <path d="M94,76 C88,86 85,96 84,106" stroke="#8a7a68" stroke-width="2" fill="none" opacity="0.45" stroke-linecap="round"/>
    <path d="M148,72 C146,84 147,94 150,102" stroke="#8a7a68" stroke-width="2" fill="none" opacity="0.45" stroke-linecap="round"/>
    <!-- 眉（平直，平静） -->
    <path d="M85,94 C92,91 100,91 106,93" stroke="#3a322a" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M134,93 C140,91 148,91 155,94" stroke="#3a322a" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <!-- 眼 -->
    <path d="M84,103 C89,97 100,97 105,103" stroke="#2a241e" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M135,103 C140,97 151,97 156,103" stroke="#2a241e" stroke-width="4" fill="none" stroke-linecap="round"/>
    <ellipse cx="94" cy="111" rx="8.5" ry="10" fill="url(#sh_iris)"/>
    <ellipse cx="145" cy="111" rx="8.5" ry="10" fill="url(#sh_iris)"/>
    <circle cx="94" cy="112" r="3.8" fill="#1c222e"/>
    <circle cx="145" cy="112" r="3.8" fill="#1c222e"/>
    <circle cx="91" cy="107" r="2.4" fill="#ffffff"/>
    <circle cx="142" cy="107" r="2.4" fill="#ffffff"/>
    <circle cx="97" cy="115" r="1.3" fill="#ffffff" opacity="0.8"/>
    <circle cx="148" cy="115" r="1.3" fill="#ffffff" opacity="0.8"/>
    <path d="M85,118 C89,121 100,121 104,118" stroke="#c8a094" stroke-width="1.4" fill="none" opacity="0.65"/>
    <path d="M136,118 C140,121 151,121 155,118" stroke="#c8a094" stroke-width="1.4" fill="none" opacity="0.65"/>
    <!-- 鼻与嘴（平缓微抿） -->
    <path d="M119,124 L121,130 L118,131" stroke="#d8ac94" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M113,138 C117,140 123,140 127,138" stroke="#b07868" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <!-- 腮红（极淡） -->
    <ellipse cx="85" cy="126" rx="7" ry="3.5" fill="#e8a090" opacity="0.22"/>
    <ellipse cx="155" cy="126" rx="7" ry="3.5" fill="#e8a090" opacity="0.22"/>
    <!-- 前发侧束 -->
    <path d="M70,84 C66,108 68,136 62,162 C72,144 76,116 76,96 Z" fill="url(#sh_hair)"/>
    <path d="M170,84 C174,108 172,136 178,162 C168,144 164,116 164,96 Z" fill="url(#sh_hair)"/>
    <!-- 轮廓光 -->
    <path d="M74,92 C74,66 92,46 118,42" stroke="#c8bca8" stroke-width="2" fill="none" opacity="0.35" stroke-linecap="round"/>
    <path d="M46,252 C44,226 48,188 56,158" stroke="#6a7488" stroke-width="1.6" fill="none" opacity="0.3"/>
  </svg>`,senior:`<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sr_hair" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#c8c8a0"/><stop offset="0.5" stop-color="#a8a880"/><stop offset="1" stop-color="#787858"/>
      </linearGradient>
      <linearGradient id="sr_hair2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#eaeac8" stop-opacity="0.55"/><stop offset="1" stop-color="#a8a880" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="sr_face" cx="0.5" cy="0.42" r="0.75">
        <stop offset="0" stop-color="#fdece0"/><stop offset="0.8" stop-color="#f5dccb"/><stop offset="1" stop-color="#eac8b4"/>
      </radialGradient>
      <linearGradient id="sr_cardigan" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#d8c8a8"/><stop offset="1" stop-color="#b8a480"/>
      </linearGradient>
    </defs>
    <!-- 后发（长发+低马尾） -->
    <path d="M58,104 C52,50 88,26 120,26 C152,26 188,50 182,104 C184,150 188,200 194,252 L166,252 L164,150 L76,150 C74,200 72,220 70,252 L46,252 C52,200 56,150 58,104 Z" fill="url(#sr_hair)"/>
    <path d="M58,104 C54,56 88,28 120,28 C152,28 186,56 182,104 L182,136 L58,136 Z" fill="url(#sr_hair2)"/>
    <!-- 低马尾（垂在右后） -->
    <path d="M178,130 C196,150 202,196 196,246 C194,268 188,288 180,300 C184,270 184,240 178,214 C174,190 170,160 166,142 Z" fill="url(#sr_hair)"/>
    <path d="M182,140 C194,164 198,204 192,244" stroke="#eaeac8" stroke-width="2" fill="none" opacity="0.45" stroke-linecap="round"/>
    <!-- 发绳 -->
    <path d="M170,138 C178,134 186,136 190,142 C184,146 176,146 170,144 Z" fill="#b8788a"/>
    <!-- 颈 -->
    <path d="M106,140 L134,140 L134,168 C134,178 106,178 106,168 Z" fill="#ecc8b4"/>
    <path d="M106,146 C114,152 126,152 134,146 L134,158 C126,164 114,164 106,158 Z" fill="#dfb4a0" opacity="0.7"/>
    <!-- 身体：米色开衫 + 白衬衫 -->
    <path d="M120,160 C158,160 196,190 202,250 L206,360 L34,360 L38,250 C44,190 82,160 120,160 Z" fill="url(#sr_cardigan)"/>
    <path d="M120,164 L120,240" stroke="#a08c68" stroke-width="2"/>
    <!-- 白衬衫领 -->
    <path d="M100,158 L120,186 L140,158 C134,150 106,150 100,158 Z" fill="#f8f6f0"/>
    <path d="M100,158 L120,186 L108,192 L92,166 Z" fill="#eae6dc"/>
    <path d="M140,158 L120,186 L132,192 L148,166 Z" fill="#eae6dc"/>
    <!-- 开衫衣襟 -->
    <path d="M92,176 C84,200 80,238 78,272 L64,272 C66,232 74,196 84,174 Z" fill="#c8b490" opacity="0.85"/>
    <path d="M148,176 C156,200 160,238 162,272 L176,272 C174,232 166,196 156,174 Z" fill="#c8b490" opacity="0.85"/>
    <!-- 细腰带 -->
    <path d="M58,296 L182,296" stroke="#a08c68" stroke-width="3" opacity="0.7"/>
    <!-- 脸（略微修长） -->
    <path d="M120,44 C149,44 165,66 165,94 C165,120 151,147 120,151 C89,147 75,120 75,94 C75,66 91,44 120,44 Z" fill="url(#sr_face)"/>
    <!-- 耳 -->
    <ellipse cx="75" cy="104" rx="7" ry="10" fill="#f0d2be"/>
    <ellipse cx="165" cy="104" rx="7" ry="10" fill="#f0d2be"/>
    <circle cx="165" cy="110" r="2" fill="#d8b0a0"/>
    <!-- 刘海（柔和斜分） -->
    <path d="M120,28 C86,28 68,54 70,88 C70,98 73,106 76,112 C80,94 86,82 94,76 C92,88 93,98 96,106 C102,92 110,80 122,74 C120,86 121,96 124,104 C130,90 138,80 150,74 C149,86 151,96 154,104 C160,92 164,84 168,80 C172,92 172,100 169,110 C173,100 174,92 172,84 C170,52 152,28 120,28 Z" fill="url(#sr_hair)"/>
    <path d="M94,76 C88,86 84,96 83,106" stroke="#eaeade" stroke-width="2" fill="none" opacity="0.5" stroke-linecap="round"/>
    <path d="M150,74 C148,86 150,96 153,104" stroke="#eaeade" stroke-width="2" fill="none" opacity="0.5" stroke-linecap="round"/>
    <!-- 眉（柔和弯） -->
    <path d="M86,95 C92,90 100,90 106,93" stroke="#7a7050" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <path d="M134,93 C140,90 148,90 154,95" stroke="#7a7050" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <!-- 眼（温柔闭眼笑 ^^） -->
    <path d="M85,110 C90,104 101,104 106,110" stroke="#4a4232" stroke-width="3.6" fill="none" stroke-linecap="round"/>
    <path d="M134,110 C139,104 150,104 155,110" stroke="#4a4232" stroke-width="3.6" fill="none" stroke-linecap="round"/>
    <path d="M86,111 C91,106 100,106 105,111" stroke="#8a8060" stroke-width="1.4" fill="none" opacity="0.5"/>
    <path d="M135,111 C140,106 149,106 154,111" stroke="#8a8060" stroke-width="1.4" fill="none" opacity="0.5"/>
    <!-- 睫毛 -->
    <path d="M84,110 L80,113 M156,110 L160,113" stroke="#4a4232" stroke-width="2" stroke-linecap="round"/>
    <!-- 鼻与嘴（温和浅笑） -->
    <path d="M119,124 L121,130 L118,131" stroke="#dfb4a0" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M112,136 C116,140 124,140 128,136" stroke="#c07868" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <!-- 腮红 -->
    <ellipse cx="85" cy="125" rx="8" ry="4" fill="#f0a0a0" opacity="0.35"/>
    <ellipse cx="155" cy="125" rx="8" ry="4" fill="#f0a0a0" opacity="0.35"/>
    <!-- 前发侧束 -->
    <path d="M70,86 C66,112 68,140 60,168 C72,148 76,120 76,98 Z" fill="url(#sr_hair)"/>
    <path d="M170,86 C174,112 172,140 180,168 C168,148 164,120 164,98 Z" fill="url(#sr_hair)"/>
    <!-- 轮廓光 -->
    <path d="M74,92 C74,66 92,46 118,42" stroke="#f2f2dc" stroke-width="2" fill="none" opacity="0.45" stroke-linecap="round"/>
    <path d="M48,252 C46,226 50,190 56,160" stroke="#c8c8a0" stroke-width="1.6" fill="none" opacity="0.35"/>
  </svg>`},SCENE_LABELS={school_gate:"樱海学园·校门",classroom:"高二(3)班教室",library:"图书馆",field:"操场",art_room:"美术室",hallway:"走廊",rooftop:"天台",home_room:"沈屿的房间",cherry_full:"樱花大道",summer:"盛夏·海边",autumn:"深秋·校园",winter:"寒冬·学园",night:"夜晚·街道",rain:"雨天·檐下",cafeteria:"食堂",seaside:"海边",sea:"海边",festival:"学园祭",sportsmeet:"运动会",attic:"旧阁楼",clock_room:"钟楼计时室",club_room:"社团活动室",courtyard:"校园庭院",forest:"林间小路",lab:"实验室",music_room:"音乐教室",observatory:"天文台",pond:"校园池塘",river:"河岸",tunnel:"旧隧道",workshop:"手作工坊",ending_good:"结局",ending_normal:"结局",ending_bad:"结局",ending_true:"真结局"},KEYWORDS={林诗雨:{desc:"第一次在走廊叫住你的班长",rarity:"normal"},小说:{desc:"林诗雨偷偷在写的东西",rarity:"rare"},角色A:{desc:"她稿纸上反复出现的角色",rarity:"normal"},全国赛:{desc:"夏织备战的赛事",rarity:"normal"},特招:{desc:"夏织家庭的隐痛",rarity:"rare"},紫:{desc:"苏念画里反复出现的颜色",rarity:"normal"},挣:{desc:"苏念画作的主题",rarity:"rare"},匿名信:{desc:"塞进你书包的神秘信",rarity:"rare"},学姐:{desc:"信的真正主人",rarity:"rare"},樱花祭:{desc:"学园最后的春夜",rarity:"hidden"},回信:{desc:"你需要给出的答案",rarity:"hidden"}},COMPOSE_RECIPES=[{a:"樱花祭",b:"回信",result:"祭信",resultName:"祭信",desc:"在樱花祭之夜送出的回信。一种只属于此刻的承诺。"},{a:"匿名信",b:"学姐",result:"未寄信",resultName:"未寄信",desc:"学姐写给自己却没有寄出的信。"},{a:"紫",b:"挣",result:"挣紫",resultName:"挣紫",desc:"从紫里挣出来——苏念真正想画的东西。"},{a:"小说",b:"角色A",result:"她就是我",resultName:"她就是我",desc:"林诗雨稿纸上的角色A，其实是她自己。"},{a:"全国赛",b:"特招",result:"她的选择",resultName:"她的选择",desc:"夏织要的不是名次，而是被允许做选择。"},{a:"学姐",b:"回信",result:"替她回",resultName:"替她回",desc:"替学姐回她没敢回给自己的那封信。"},{a:"祭信",b:"未寄信",result:"樱花信",resultName:"樱花信",desc:"把祭信与未寄信合在一起，就是打破循环的钥匙。"},{a:"小说",b:"紫",result:"彼此书页",resultName:"彼此的书页",desc:"她的稿纸和他的画布，在同一张桌上摊开。"},{a:"全国赛",b:"角色A",result:"起跑底稿",resultName:"起跑线的底稿",desc:"她起跑前，也在纸上写过一个名字。"},{a:"樱花祭",b:"学姐",result:"樱花的旧约",resultName:"樱花的旧约",desc:"很多年前，她也曾在樱花祭做过同样的选择。"},{a:"匿名信",b:"回信",result:"纸的来处",resultName:"纸的来处",desc:"信是写给谁的，其实从来都不难猜。"}];window.COMPOSE_RECIPES=COMPOSE_RECIPES;const COMPOSED_MEMORIES={祭信:{id:"合成·祭信",title:"樱花祭的回信",text:"那一晚的信，写完就封上了口。樱花落在信封上，像谁盖下的邮戳。"},未寄信:{id:"合成·未寄信",title:"没贴邮票的信",text:"抽屉最深处有一封没贴邮票的信。收信人那一栏，她始终没敢写。"},挣紫:{id:"合成·挣紫",title:"挣出来的紫",text:"画布上涂了又涂的紫。她说：紫是憋在胸口的那口气——画出来，才能喘上来。"},她就是我:{id:"合成·她就是我",title:"角色A的底稿",text:"稿纸上角色A说过的话，她本人一句都没说过。可你知道——那就是她。"},她的选择:{id:"合成·她的选择",title:"并排的两张纸",text:"报名表和特招协议并排放在桌上。她最后选的，不是那条更稳的路。"},替她回:{id:"合成·替她回",title:"代笔的勇气",text:"有些信不是写给收信人的，是写给不敢回信的自己。你替她落笔的那一刻，她终于敢看了。"},樱花信:{id:"合成·樱花信",title:"寄往循环之外",text:"祭信与未寄信叠在一起，折痕刚好吻合。原来她写给我的每一句，都是写给她自己的下一句。"},彼此书页:{id:"合成·彼此书页",title:"摊开的纸页",text:"她的稿纸和她的画布摊在同一张桌上。紫渗进字缝，字落进紫里——她们的故事，一直在互相补全。"},起跑底稿:{id:"合成·起跑底稿",title:"起跑前的名字",text:"秒表按下之前，她在掌心写了一个名字，又擦掉。那场比赛她跑得飞快——像在追赶纸上的那个角色。"},樱花的旧约:{id:"合成·樱花的旧约",title:"更早的春天",text:"校刊旧页里夹着一张照片：很多年前的樱花祭，一个女生站在同样的位置，面前也放着一封没寄出的信。她不是第一个走这条路的人。"},纸的来处:{id:"合成·纸的来处",title:"信纸背面",text:"信纸背面有一行极淡的字，是写给自己看的：「如果你收到这封信，说明我终于寄出去了。」"}};window.COMPOSED_MEMORIES=COMPOSED_MEMORIES;const CGS=[{id:"cg_meet_shiyu",title:"走廊的初次相遇",heroine:"林诗雨",img:"assets/cg/cg_meet_shiyu.webp?v=3.4.73",svg:'<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="cg1_wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4a72"/><stop offset="0.7" stop-color="#3f3354"/><stop offset="1" stop-color="#2c2340"/></linearGradient><linearGradient id="cg1_win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe8c8"/><stop offset="1" stop-color="#f0b890"/></linearGradient></defs><rect width="400" height="240" fill="url(#cg1_wall)"/><rect x="30" y="24" width="70" height="96" rx="4" fill="url(#cg1_win)" opacity="0.9"/><rect x="150" y="24" width="70" height="96" rx="4" fill="url(#cg1_win)" opacity="0.75"/><rect x="270" y="24" width="70" height="96" rx="4" fill="url(#cg1_win)" opacity="0.6"/><rect x="0" y="140" width="400" height="6" fill="#241c34"/><rect x="0" y="146" width="400" height="94" fill="#4a3c5e"/><rect x="0" y="146" width="400" height="4" fill="#6a5a80" opacity="0.6"/><path d="M0,180 L400,160" stroke="#2c2340" stroke-width="3" opacity="0.5"/><path d="M60,150 L72,240 M140,146 L146,240 M220,143 L222,240 M300,140 L300,240" stroke="#241c34" stroke-width="4" opacity="0.7"/><g><circle cx="188" cy="102" r="17" fill="#fde2cc"/><path d="M172,96 C172,78 204,78 204,96 L206,88 C206,66 170,66 170,88 Z" fill="#2a2438"/><path d="M170,92 C166,120 168,140 164,156 L212,156 C208,140 210,120 206,92 Z" fill="#3a4a6e"/><path d="M182,158 L186,188 L176,188 Z" fill="#f4f6f8"/><path d="M196,120 C200,130 202,140 200,150" stroke="#2c3854" stroke-width="3" fill="none"/><ellipse cx="188" cy="188" rx="30" ry="5" fill="#1a1428" opacity="0.5"/></g><g opacity="0.9"><circle cx="330" cy="112" r="15" fill="#fde2cc"/><path d="M316,106 C316,90 344,90 344,106 L346,98 C346,78 314,78 314,98 Z" fill="#262138"/><path d="M314,100 C310,126 312,142 308,156 L352,156 C348,142 350,126 346,100 Z" fill="#33415e"/><path d="M324,158 L328,186 L318,186 Z" fill="#f4f6f8"/></g><g fill="#f0b8c8"><ellipse cx="90" cy="60" rx="5" ry="2.4" transform="rotate(24 90 60)"/><ellipse cx="260" cy="40" rx="5" ry="2.4" transform="rotate(-18 260 40)"/><ellipse cx="360" cy="70" rx="5" ry="2.4" transform="rotate(40 360 70)"/><ellipse cx="120" cy="130" rx="5" ry="2.4" transform="rotate(-30 120 130)"/></g><text x="200" y="222" text-anchor="middle" fill="#ffd8e4" font-size="14" font-family="serif">— 走廊的初次相遇 —</text></svg>'},{id:"cg_meet_xiazhi",title:"操场上的阳光",heroine:"夏织",img:"assets/cg/cg_meet_xiazhi.webp?v=3.4.73",svg:'<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="cg2_sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7ec0e8"/><stop offset="0.65" stop-color="#a8d4ec"/><stop offset="1" stop-color="#d4ecf4"/></linearGradient><linearGradient id="cg2_track" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c89058"/><stop offset="1" stop-color="#a87038"/></linearGradient></defs><rect width="400" height="240" fill="url(#cg2_sky)"/><ellipse cx="90" cy="46" rx="46" ry="13" fill="#ffffff" opacity="0.85"/><ellipse cx="300" cy="30" rx="56" ry="15" fill="#ffffff" opacity="0.7"/><circle cx="352" cy="42" r="20" fill="#ffe890" opacity="0.95"/><circle cx="352" cy="42" r="30" fill="#ffe890" opacity="0.25"/><rect y="140" width="400" height="100" fill="#9bc97a"/><rect y="140" width="400" height="10" fill="#b8dc8e"/><rect y="150" width="400" height="90" fill="url(#cg2_track)"/><g stroke="#f4e8d0" stroke-width="3" opacity="0.85"><line x1="0" y1="168" x2="400" y2="162"/><line x1="0" y1="186" x2="400" y2="176"/><line x1="0" y1="208" x2="400" y2="194"/></g><g><circle cx="200" cy="96" r="15" fill="#f8d4b8"/><path d="M186,90 C186,76 214,76 214,90 L216,82 C216,64 184,64 184,82 Z" fill="#8a5a30"/><path d="M186,86 C176,96 172,116 170,134 L178,134 C176,116 180,100 188,92 Z" fill="#8a5a30"/><path d="M190,108 L210,108 L214,152 L186,152 Z" fill="#33415e"/><path d="M190,110 C182,118 176,128 172,136" stroke="#f8d4b8" stroke-width="6" stroke-linecap="round"/><path d="M210,110 C218,118 224,128 228,136" stroke="#f8d4b8" stroke-width="6" stroke-linecap="round"/><path d="M188,152 L182,186 L190,188 L199,154 L208,186 L216,184 L210,152 Z" fill="#f8d4b8"/><path d="M180,182 L191,184 M209,184 L219,182" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/><path d="M200,168 L206,150 L210,152 Z" fill="#f0a858" opacity="0.9"/><ellipse cx="199" cy="190" rx="26" ry="5" fill="#6a4820" opacity="0.4"/></g><g stroke="#ffffff" stroke-width="1.4" opacity="0.5"><line x1="150" y1="90" x2="118" y2="72"/><line x1="146" y1="104" x2="108" y2="96"/><line x1="250" y1="92" x2="282" y2="74"/></g><text x="200" y="225" text-anchor="middle" fill="#5a3818" font-size="14" font-family="serif">— 操场上的阳光 —</text></svg>'},{id:"cg_meet_sunian",title:"画室里的紫",heroine:"苏念",img:"assets/cg/cg_meet_sunian.webp?v=3.4.73",svg:'<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="cg3_room" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3c66"/><stop offset="1" stop-color="#2c2344"/></linearGradient><linearGradient id="cg3_canvas" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a8ac8"/><stop offset="0.6" stop-color="#7a68a8"/><stop offset="1" stop-color="#5a4890"/></linearGradient><radialGradient id="cg3_glow" cx="0.32" cy="0.42" r="0.6"><stop offset="0" stop-color="#ffe8c8" stop-opacity="0.5"/><stop offset="1" stop-color="#ffe8c8" stop-opacity="0"/></radialGradient></defs><rect width="400" height="240" fill="url(#cg3_room)"/><rect x="40" y="30" width="60" height="88" fill="#6a5a8a" opacity="0.7"/><rect x="44" y="34" width="52" height="70" fill="#ffd8a0" opacity="0.75"/><rect width="400" height="240" fill="url(#cg3_glow)"/><rect y="170" width="400" height="70" fill="#241c38"/><g><rect x="96" y="58" width="10" height="130" fill="#5a4a3a"/><rect x="96" y="58" width="150" height="6" fill="#5a4a3a"/><rect x="96" y="182" width="150" height="6" fill="#4a3c2e"/><rect x="108" y="66" width="126" height="112" fill="#f4f0e4"/><rect x="112" y="70" width="118" height="104" fill="url(#cg3_canvas)"/><path d="M126,140 C140,110 150,96 166,88 C160,108 162,124 158,140 C148,146 134,146 126,140 Z" fill="#b8a8e0" opacity="0.8"/><path d="M180,96 C196,88 210,92 218,104 C210,100 196,102 188,110 C186,104 182,100 180,96 Z" fill="#d4c8f0" opacity="0.6"/></g><g><circle cx="290" cy="98" r="16" fill="#f8dcc8"/><path d="M275,92 C275,76 305,76 305,92 L307,84 C307,64 273,64 273,84 Z" fill="#b8a8e0"/><path d="M275,90 L268,66 L273,64 L279,90 Z" fill="#c8a060"/><path d="M278,158 L272,196 L282,196 L288,158 Z" fill="#8a7ac0"/><path d="M276,158 L292,158 L296,220 L268,220 Z" fill="#4a3c66"/><ellipse cx="284" cy="222" rx="26" ry="4" fill="#1a1428" opacity="0.5"/></g><g fill="#8a7ac8"><ellipse cx="200" cy="196" rx="10" ry="3"/><circle cx="224" cy="200" r="5" fill="#b8a8e0"/><rect x="150" y="192" width="8" height="10" fill="#c8a060"/></g><text x="200" y="232" text-anchor="middle" fill="#c8b8e8" font-size="14" font-family="serif">— 画室里的紫 —</text></svg>'},{id:"cg_letter",title:"樱花瓣的信",heroine:"共通",img:"assets/cg/cg_letter.webp?v=3.4.73",svg:'<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="cg4_bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3448"/><stop offset="1" stop-color="#2c1e30"/></linearGradient><radialGradient id="cg4_lamp" cx="0.5" cy="0.18" r="0.7"><stop offset="0" stop-color="#ffdf9e" stop-opacity="0.55"/><stop offset="1" stop-color="#ffdf9e" stop-opacity="0"/></radialGradient><linearGradient id="cg4_paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f4e8d8"/></linearGradient></defs><rect width="400" height="240" fill="url(#cg4_bg)"/><rect width="400" height="240" fill="url(#cg4_lamp)"/><rect y="150" width="400" height="90" fill="#5a4438"/><path d="M0,150 L400,150 L400,154 L0,154 Z" fill="#6a5244"/><path d="M0,182 L400,178" stroke="#4a3830" stroke-width="2"/><rect x="120" y="64" width="160" height="110" rx="3" fill="url(#cg4_paper)" transform="rotate(-2 200 119)"/><rect x="126" y="70" width="148" height="98" fill="none" stroke="#e8d8c0" stroke-width="1" transform="rotate(-2 200 119)"/><g stroke="#c8b8a0" stroke-width="1.4" opacity="0.8" transform="rotate(-2 200 119)"><line x1="140" y1="92" x2="258" y2="90"/><line x1="140" y1="106" x2="250" y2="104"/><line x1="140" y1="120" x2="256" y2="118"/><line x1="140" y1="134" x2="228" y2="133"/></g><path d="M196,58 C192,50 196,44 200,42 C204,44 208,50 204,58 C202,61 198,61 196,58 Z" fill="#f0a8b8" transform="rotate(-14 200 50)"/><path d="M198,52 C198,48 202,46 203,49" stroke="#e08898" stroke-width="1" fill="none"/><g fill="#f0a8b8"><ellipse cx="90" cy="90" rx="6" ry="2.8" transform="rotate(28 90 90)"/><ellipse cx="320" cy="70" rx="6" ry="2.8" transform="rotate(-24 320 70)"/><ellipse cx="310" cy="170" rx="6" ry="2.8" transform="rotate(18 310 170)"/><ellipse cx="70" cy="180" rx="6" ry="2.8" transform="rotate(-40 70 180)"/><ellipse cx="240" cy="200" rx="6" ry="2.8" transform="rotate(12 240 200)"/></g><text x="200" y="228" text-anchor="middle" fill="#ffd8e4" font-size="14" font-family="serif">— 樱花瓣的信 —</text></svg>'},{id:"cg_sportsmeet",title:"运动会终点",heroine:"共通",img:"assets/cg/cg_sportsmeet.webp?v=3.4.73",svg:'<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="cg5_sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7ec0e8"/><stop offset="1" stop-color="#c8e4f0"/></linearGradient><linearGradient id="cg5_track" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c89058"/><stop offset="1" stop-color="#9a6430"/></linearGradient></defs><rect width="400" height="240" fill="url(#cg5_sky)"/><rect y="88" width="400" height="30" fill="#8a9ab0"/><g fill="#e8e8f0"><rect x="18" y="92" width="12" height="22" rx="2"/><rect x="48" y="92" width="12" height="22" rx="2"/><rect x="78" y="92" width="12" height="22" rx="2"/><rect x="108" y="92" width="12" height="22" rx="2"/><rect x="138" y="92" width="12" height="22" rx="2"/><rect x="250" y="92" width="12" height="22" rx="2"/><rect x="280" y="92" width="12" height="22" rx="2"/><rect x="310" y="92" width="12" height="22" rx="2"/><rect x="340" y="92" width="12" height="22" rx="2"/></g><g><path d="M170,88 L186,60 L202,88 Z" fill="#e87070"/><path d="M186,60 L186,88" stroke="#c85858" stroke-width="2"/><path d="M236,84 L252,58 L268,84 Z" fill="#6890c8"/><path d="M252,58 L252,84" stroke="#5070a8" stroke-width="2"/></g><rect y="118" width="400" height="122" fill="url(#cg5_track)"/><g stroke="#f4e8d0" stroke-width="3" opacity="0.85"><line x1="0" y1="146" x2="400" y2="140"/><line x1="0" y1="170" x2="400" y2="158"/><line x1="0" y1="196" x2="400" y2="180"/><line x1="0" y1="222" x2="400" y2="204"/></g><rect x="352" y="96" width="8" height="70" fill="#ffffff"/><path d="M352,96 L384,104 L352,112 Z" fill="#ff6060"/><g><ellipse cx="230" cy="182" rx="30" ry="6" fill="#6a4820" opacity="0.5"/><circle cx="230" cy="108" r="14" fill="#f8d4b8"/><path d="M217,102 C217,88 243,88 243,102 L245,96 C245,78 215,78 215,96 Z" fill="#8a5a30"/><path d="M221,122 L239,122 L242,160 L218,160 Z" fill="#33415e"/><path d="M222,124 C214,130 206,134 198,136" stroke="#f8d4b8" stroke-width="6" stroke-linecap="round"/><path d="M238,124 C248,128 258,128 268,124" stroke="#f8d4b8" stroke-width="6" stroke-linecap="round"/><path d="M220,160 L210,190 L218,192 L229,162 L240,190 L248,188 L240,160 Z" fill="#f8d4b8"/><path d="M208,188 L219,190 M240,188 L250,186" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/><rect x="226" y="130" width="10" height="8" fill="#ffffff" opacity="0.9"/></g><g stroke="#ffffff" stroke-width="1.6" opacity="0.55"><line x1="180" y1="120" x2="146" y2="102"/><line x1="276" y1="126" x2="312" y2="110"/></g><text x="200" y="230" text-anchor="middle" fill="#5a3818" font-size="14" font-family="serif">— 运动会终点 —</text></svg>'},{id:"cg_festival",title:"学园祭之夜",heroine:"共通",img:"assets/cg/cg_festival.webp?v=3.4.73",svg:'<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="cg6_sky" cx="0.5" cy="0.32" r="0.9"><stop offset="0" stop-color="#ffb8c8"/><stop offset="0.5" stop-color="#8a5a80"/><stop offset="1" stop-color="#2c1a44"/></radialGradient><linearGradient id="cg6_ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#241838"/><stop offset="1" stop-color="#160e26"/></linearGradient></defs><rect width="400" height="240" fill="url(#cg6_sky)"/><g fill="#fff8ee"><circle cx="60" cy="36" r="2.4" opacity="0.9"/><circle cx="130" cy="22" r="1.8" opacity="0.7"/><circle cx="210" cy="30" r="2" opacity="0.8"/><circle cx="300" cy="24" r="1.6" opacity="0.6"/><circle cx="352" cy="48" r="2.2" opacity="0.85"/><circle cx="36" cy="70" r="1.5" opacity="0.6"/></g><circle cx="336" cy="60" r="18" fill="#fff4d8" opacity="0.95"/><circle cx="336" cy="60" r="26" fill="#fff4d8" opacity="0.2"/><path d="M60,120 C40,110 36,84 52,68 C48,92 56,108 74,118 Z" fill="#2c1a44"/><path d="M92,96 C110,74 138,72 156,90" stroke="#1c122e" stroke-width="14" fill="none" stroke-linecap="round"/><rect y="168" width="400" height="72" fill="url(#cg6_ground)"/><g><path d="M70,120 L82,120 L80,178 L72,178 Z" fill="#5a4a3a"/><ellipse cx="76" cy="116" rx="20" ry="12" fill="#ffb060"/><ellipse cx="76" cy="116" rx="20" ry="12" fill="none" stroke="#ff8848" stroke-width="1.5"/><line x1="68" y1="110" x2="68" y2="122" stroke="#e08838" stroke-width="1.4"/><line x1="76" y1="106" x2="76" y2="126" stroke="#e08838" stroke-width="1.4"/><line x1="84" y1="110" x2="84" y2="122" stroke="#e08838" stroke-width="1.4"/><rect x="69" y="101" width="14" height="4" rx="1.5" fill="#8a5a28"/><line x1="76" y1="128" x2="76" y2="136" stroke="#d86838" stroke-width="2"/></g><g><path d="M180,112 L192,112 L190,174 L182,174 Z" fill="#5a4a3a"/><ellipse cx="186" cy="108" rx="22" ry="13" fill="#ffb868"/><ellipse cx="186" cy="108" rx="22" ry="13" fill="none" stroke="#ff8848" stroke-width="1.5"/><line x1="177" y1="102" x2="177" y2="115" stroke="#e08838" stroke-width="1.4"/><line x1="186" y1="97" x2="186" y2="119" stroke="#e08838" stroke-width="1.4"/><line x1="195" y1="102" x2="195" y2="115" stroke="#e08838" stroke-width="1.4"/><rect x="178" y="93" width="15" height="4" rx="1.5" fill="#8a5a28"/><line x1="186" y1="120" x2="186" y2="129" stroke="#d86838" stroke-width="2"/></g><g><path d="M290,118 L302,118 L300,176 L292,176 Z" fill="#5a4a3a"/><ellipse cx="296" cy="114" rx="20" ry="12" fill="#ffc078"/><ellipse cx="296" cy="114" rx="20" ry="12" fill="none" stroke="#ff8848" stroke-width="1.5"/><line x1="288" y1="108" x2="288" y2="120" stroke="#e08838" stroke-width="1.4"/><line x1="296" y1="104" x2="296" y2="124" stroke="#e08838" stroke-width="1.4"/><line x1="304" y1="108" x2="304" y2="120" stroke="#e08838" stroke-width="1.4"/><rect x="289" y="99" width="14" height="4" rx="1.5" fill="#8a5a28"/><line x1="296" y1="126" x2="296" y2="134" stroke="#d86838" stroke-width="2"/></g><g><rect x="120" y="150" width="130" height="24" fill="#3a2450"/><path d="M120,150 L250,150 L244,138 L126,138 Z" fill="#c85a68"/><path d="M132,144 L238,144" stroke="#e87878" stroke-width="2" opacity="0.7"/><g fill="#ffd890"><rect x="140" y="155" width="16" height="12" rx="2"/><rect x="168" y="155" width="16" height="12" rx="2"/><rect x="196" y="155" width="16" height="12" rx="2"/><rect x="224" y="155" width="16" height="12" rx="2"/></g></g><g fill="#ffb8c8"><ellipse cx="100" cy="196" rx="5" ry="2.4" transform="rotate(20 100 196)"/><ellipse cx="330" cy="204" rx="5" ry="2.4" transform="rotate(-16 330 204)"/><ellipse cx="52" cy="212" rx="5" ry="2.4" transform="rotate(34 52 212)"/></g><text x="200" y="230" text-anchor="middle" fill="#ffd8e4" font-size="14" font-family="serif">— 学园祭之夜 —</text></svg>'},{id:"cg_shiyu_good",title:"回 头",heroine:"林诗雨",img:"assets/cg/cg_shiyu_good.webp?v=3.4.73",svg:'<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="cg7_sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffdf9e"/><stop offset="0.6" stop-color="#f0a878"/><stop offset="1" stop-color="#d88060"/></linearGradient><radialGradient id="cg7_sun" cx="0.72" cy="0.4" r="0.5"><stop offset="0" stop-color="#fff4d8" stop-opacity="0.9"/><stop offset="1" stop-color="#fff4d8" stop-opacity="0"/></radialGradient></defs><rect width="400" height="240" fill="url(#cg7_sky)"/><rect width="400" height="240" fill="url(#cg7_sun)"/><circle cx="288" cy="96" r="26" fill="#fff8e0"/><circle cx="288" cy="96" r="40" fill="#fff8e0" opacity="0.3"/><path d="M0,160 L400,152 L400,240 L0,240 Z" fill="#8a6850"/><path d="M0,160 L400,152" stroke="#a08260" stroke-width="3"/><g fill="#5a4a68" opacity="0.85"><rect x="20" y="90" width="46" height="70"/><rect x="330" y="84" width="50" height="72"/></g><g fill="#3a2c4a"><rect x="26" y="98" width="10" height="12"/><rect x="42" y="98" width="10" height="12"/><rect x="338" y="92" width="10" height="12"/><rect x="354" y="92" width="10" height="12"/></g><g><ellipse cx="176" cy="196" rx="40" ry="7" fill="#4a3020" opacity="0.5"/><circle cx="176" cy="106" r="18" fill="#f8dcc4"/><path d="M156,100 C156,74 196,74 196,100 L198,90 C198,66 154,66 154,90 Z" fill="#2a2438"/><path d="M158,96 C150,120 152,146 148,166 L162,166 C164,146 166,120 166,102 Z" fill="#2a2438"/><path d="M194,98 C202,120 204,146 208,166 L194,166 C192,146 190,120 190,102 Z" fill="#2a2438"/><path d="M160,126 C152,138 148,150 146,160 M192,126 C200,138 204,150 206,160" stroke="#2a2438" stroke-width="9" stroke-linecap="round"/><path d="M162,118 L190,118 L196,168 L156,168 Z" fill="#3a4a6e"/><path d="M176,124 L176,164" stroke="#2c3854" stroke-width="2"/><path d="M168,122 L176,132 L184,122" fill="none" stroke="#a8c5e8" stroke-width="2.4"/><circle cx="176" cy="106" r="2" fill="#e8a0a0" opacity="0.4"/></g><path d="M282,84 C296,74 312,74 322,82" stroke="#fff4d8" stroke-width="2" fill="none" opacity="0.6"/><g fill="#ffd8a0"><ellipse cx="80" cy="70" rx="5" ry="2.4" transform="rotate(22 80 70)"/><ellipse cx="140" cy="52" rx="5" ry="2.4" transform="rotate(-18 140 52)"/><ellipse cx="240" cy="60" rx="5" ry="2.4" transform="rotate(30 240 60)"/></g><text x="200" y="228" text-anchor="middle" fill="#5a3818" font-size="14" font-family="serif">— 回 头 —</text></svg>'},{id:"cg_xiazhi_good",title:"终 点 线",heroine:"夏织",img:"assets/cg/cg_xiazhi_good.webp?v=3.4.73",svg:'<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="cg8_sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#68b8e8"/><stop offset="1" stop-color="#c0e2f2"/></linearGradient><linearGradient id="cg8_track" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d09858"/><stop offset="1" stop-color="#a06830"/></linearGradient></defs><rect width="400" height="240" fill="url(#cg8_sky)"/><ellipse cx="80" cy="40" rx="44" ry="12" fill="#ffffff" opacity="0.8"/><ellipse cx="300" cy="28" rx="52" ry="14" fill="#ffffff" opacity="0.65"/><rect y="120" width="400" height="120" fill="url(#cg8_track)"/><rect x="0" y="112" width="400" height="8" fill="#ffffff"/><rect x="352" y="112" width="6" height="8" fill="#1a1a1a"/><g stroke="#f4e8d0" stroke-width="3.4" opacity="0.9"><line x1="0" y1="150" x2="400" y2="140"/><line x1="0" y1="180" x2="400" y2="164"/><line x1="0" y1="212" x2="400" y2="190"/></g><g><path d="M356,120 L356,196" stroke="#ffffff" stroke-width="5"/><g fill="#ff8080"><path d="M357,124 L378,130 L357,136 Z"/><path d="M357,138 L378,144 L357,150 Z"/></g></g><g><ellipse cx="300" cy="182" rx="34" ry="6" fill="#6a4820" opacity="0.5"/><circle cx="288" cy="98" r="14.5" fill="#f8d4b8"/><path d="M275,92 C275,78 301,78 301,92 L303,84 C303,66 273,66 273,84 Z" fill="#8a5a30"/><path d="M275,88 C266,98 260,112 256,124 L264,126 C268,112 272,102 280,94 Z" fill="#8a5a30"/><path d="M280,110 L298,112 L306,152 L282,154 Z" fill="#33415e"/><path d="M282,114 C272,116 262,116 252,114" stroke="#f8d4b8" stroke-width="7" stroke-linecap="round"/><path d="M296,114 C306,118 316,120 328,120" stroke="#f8d4b8" stroke-width="7" stroke-linecap="round"/><path d="M284,152 L278,188 L286,190 L294,156 L304,188 L312,186 L306,152 Z" fill="#f8d4b8"/><path d="M276,186 L287,188 M304,186 L313,184" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/><rect x="284" y="122" width="11" height="8" fill="#ffffff" opacity="0.9"/><path d="M296,112 C312,106 330,102 344,102" stroke="#f8d4b8" stroke-width="7" stroke-linecap="round" opacity="0.95"/></g><g stroke="#ffffff" stroke-width="2" opacity="0.6"><line x1="230" y1="100" x2="186" y2="82"/><line x1="236" y1="116" x2="182" y2="106"/><line x1="246" y1="132" x2="192" y2="130"/></g><text x="200" y="230" text-anchor="middle" fill="#5a3818" font-size="14" font-family="serif">— 终 点 线 —</text></svg>'},{id:"cg_sunian_good",title:"挣",heroine:"苏念",img:"assets/cg/cg_sunian_good.webp?v=3.4.73",svg:'<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="cg9_bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2440"/><stop offset="1" stop-color="#1a142e"/></linearGradient><radialGradient id="cg9_spot" cx="0.5" cy="0.42" r="0.55"><stop offset="0" stop-color="#fff8e8" stop-opacity="0.5"/><stop offset="0.7" stop-color="#fff8e8" stop-opacity="0.12"/><stop offset="1" stop-color="#fff8e8" stop-opacity="0"/></radialGradient><linearGradient id="cg9_purple" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a78c8"/><stop offset="0.55" stop-color="#6a58a8"/><stop offset="1" stop-color="#4a3a88"/></linearGradient></defs><rect width="400" height="240" fill="url(#cg9_bg)"/><rect width="400" height="240" fill="url(#cg9_spot)"/><rect x="88" y="40" width="224" height="150" rx="4" fill="#3a3050"/><rect x="96" y="48" width="208" height="134" fill="#f4f0e4"/><rect x="100" y="52" width="200" height="126" fill="url(#cg9_purple)"/><g><path d="M158,178 C150,150 152,116 166,92 C172,80 184,72 196,72 C186,84 182,98 184,112 C190,100 198,94 208,92 C200,102 196,116 198,130 C206,120 216,116 226,118 C216,124 208,136 206,148 C204,160 196,172 184,178 C176,181 166,181 158,178 Z" fill="#e8d8f8"/><path d="M170,140 C176,126 186,116 198,112 C192,122 188,134 188,146 C182,144 176,142 170,140 Z" fill="#c8b8e8" opacity="0.7"/><circle cx="194" cy="98" r="7" fill="#f8f0ff"/><path d="M191,96 C192,93 196,92 198,94" stroke="#8a72c8" stroke-width="1.4" fill="none"/><path d="M190,104 C193,106 197,106 200,104" stroke="#8a72c8" stroke-width="1.4" fill="none" stroke-linecap="round"/></g><path d="M100,52 L100,178" stroke="#fff8e8" stroke-width="1.6" opacity="0.25"/><rect x="60" y="190" width="280" height="10" rx="3" fill="#3a3050"/><g fill="#8a7ac8"><ellipse cx="84" cy="206" rx="12" ry="3.4"/><rect x="300" y="198" width="24" height="9" rx="2" fill="#c8a060"/></g><g stroke="#c8b8e8" stroke-width="1.6" opacity="0.5"><line x1="120" y1="30" x2="150" y2="16"/><line x1="260" y1="28" x2="290" y2="14"/></g><text x="200" y="226" text-anchor="middle" fill="#c8b8e8" font-size="15" font-family="serif">— 挣 —</text></svg>'},{id:"cg_senior_shadow",title:"看 见",heroine:"学姐",img:"assets/cg/cg_senior_shadow.webp?v=3.4.73",svg:'<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="cg11_sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#241e38"/><stop offset="0.6" stop-color="#4a3458"/><stop offset="1" stop-color="#8a5a78"/></linearGradient><radialGradient id="cg11_glow" cx="0.62" cy="0.35" r="0.5"><stop offset="0" stop-color="#ffd8a8" stop-opacity="0.45"/><stop offset="1" stop-color="#ffd8a8" stop-opacity="0"/></radialGradient><linearGradient id="cg11_ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2038"/><stop offset="1" stop-color="#160e22"/></linearGradient></defs><rect width="400" height="240" fill="url(#cg11_sky)"/><rect width="400" height="240" fill="url(#cg11_glow)"/><circle cx="322" cy="52" r="16" fill="#fff4d8" opacity="0.9"/><circle cx="322" cy="52" r="26" fill="#fff4d8" opacity="0.15"/><rect x="34" y="78" width="210" height="98" rx="2" fill="#241a34"/><rect x="44" y="88" width="26" height="22" fill="#ffcf8a" opacity="0.75"/><rect x="84" y="88" width="26" height="22" fill="#ffcf8a" opacity="0.25"/><rect x="124" y="88" width="26" height="22" fill="#ffcf8a" opacity="0.15"/><rect x="164" y="88" width="26" height="22" fill="#ffcf8a" opacity="0.25"/><rect x="204" y="88" width="26" height="22" fill="#ffcf8a" opacity="0.6"/><path d="M28,78 L244,78 L236,70 L36,70 Z" fill="#1a1228"/><rect y="176" width="400" height="64" fill="url(#cg11_ground)"/><rect y="176" width="400" height="4" fill="#4a3858"/><rect y="196" width="400" height="3" fill="#3a2a48" opacity="0.8"/><g fill="#1a1226"><circle cx="178" cy="146" r="11"/><path d="M166,158 C166,170 168,180 170,190 L188,190 C190,178 190,168 188,158 Z"/><circle cx="222" cy="150" r="10"/><path d="M211,161 C211,172 213,181 215,190 L231,190 C233,180 233,170 231,161 Z"/></g><rect x="192" y="176" width="22" height="14" rx="1.5" fill="#fff6e6" transform="rotate(-6 203 183)"/><path d="M193,177 L203,184 L213,177" stroke="#d8b8a0" stroke-width="1" fill="none" transform="rotate(-6 203 183)"/><g fill="#f0a8b8" opacity="0.85"><ellipse cx="70" cy="120" rx="5" ry="2.4" transform="rotate(24 70 120)"/><ellipse cx="130" cy="60" rx="5" ry="2.4" transform="rotate(-20 130 60)"/><ellipse cx="280" cy="92" rx="5" ry="2.4" transform="rotate(32 280 92)"/><ellipse cx="356" cy="140" rx="5" ry="2.4" transform="rotate(-26 356 140)"/><ellipse cx="250" cy="204" rx="5" ry="2.4" transform="rotate(16 250 204)"/><ellipse cx="58" cy="206" rx="5" ry="2.4" transform="rotate(-34 58 206)"/></g><text x="200" y="228" text-anchor="middle" fill="#ffd8e4" font-size="14" font-family="serif">— 看 见 —</text></svg>'},{id:"cg_true",title:"樱 花 信",heroine:"真结局",img:"assets/cg/cg_true.webp?v=3.4.73",svg:'<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="cg10_sky" cx="0.5" cy="0.38" r="0.85"><stop offset="0" stop-color="#fff4e0"/><stop offset="0.45" stop-color="#f0b0b8"/><stop offset="1" stop-color="#7a4a6e"/></radialGradient><linearGradient id="cg10_ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2848"/><stop offset="1" stop-color="#241634"/></linearGradient><linearGradient id="cg10_paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f8ecd8"/></linearGradient><radialGradient id="cg10_glow" cx="0.5" cy="0.52" r="0.4"><stop offset="0" stop-color="#fff8e0" stop-opacity="0.75"/><stop offset="1" stop-color="#fff8e0" stop-opacity="0"/></radialGradient></defs><rect width="400" height="240" fill="url(#cg10_sky)"/><g fill="#fff8ee" opacity="0.9"><circle cx="50" cy="30" r="2"/><circle cx="120" cy="20" r="1.6"/><circle cx="260" cy="24" r="1.8"/><circle cx="340" cy="34" r="2.2"/><circle cx="30" cy="66" r="1.5"/></g><g fill="#3a2848"><circle cx="128" cy="80" r="30"/><circle cx="164" cy="62" r="34"/><circle cx="200" cy="52" r="38"/><circle cx="236" cy="62" r="34"/><circle cx="272" cy="80" r="30"/><circle cx="146" cy="96" r="24"/><circle cx="254" cy="96" r="24"/></g><path d="M200,86 L200,168" stroke="#2c1e3a" stroke-width="9"/><path d="M200,110 C186,104 174,96 168,88 M200,118 C214,112 226,104 232,96" stroke="#2c1e3a" stroke-width="5" fill="none"/><g fill="#f0a8b8"><ellipse cx="80" cy="120" rx="6" ry="2.8" transform="rotate(26 80 120)"/><ellipse cx="330" cy="110" rx="6" ry="2.8" transform="rotate(-22 330 110)"/><ellipse cx="46" cy="160" rx="6" ry="2.8" transform="rotate(-38 46 160)"/><ellipse cx="356" cy="166" rx="6" ry="2.8" transform="rotate(30 356 166)"/><ellipse cx="120" cy="200" rx="6" ry="2.8" transform="rotate(14 120 200)"/><ellipse cx="284" cy="204" rx="6" ry="2.8" transform="rotate(-28 284 204)"/></g><rect y="168" width="400" height="72" fill="url(#cg10_ground)"/><rect width="400" height="240" fill="url(#cg10_glow)"/><g transform="rotate(-2 200 148)"><rect x="152" y="112" width="96" height="72" rx="3" fill="url(#cg10_paper)"/><path d="M200,118 C195,110 184,108 178,114 C172,120 174,130 180,134 L200,148 L220,134 C226,130 228,120 222,114 C216,108 205,110 200,118 Z" fill="#e87888"/><g stroke="#c8b8a0" stroke-width="1.2" opacity="0.8"><line x1="164" y1="158" x2="236" y2="156"/><line x1="164" y1="168" x2="228" y2="167"/></g></g><g fill="#ffdf9e"><path d="M150,180 L158,180 L156,192 L152,192 Z"/><path d="M244,178 L252,178 L250,190 L246,190 Z"/></g><text x="200" y="228" text-anchor="middle" fill="#fff8ee" font-size="16" font-family="serif">— 樱 花 信 —</text></svg>'}],ENDINGS=[{id:"shiyu_good",heroine:"林诗雨",title:"回 头",type:"GOOD",note:"分支点：替她写出「活下去」的开场。她会继续写——外婆的那本，也会有下一本。",desc:"她终于敢回头。"},{id:"shiyu_normal",heroine:"林诗雨",title:"半 章",type:"NORMAL",note:"分支点：建议她先写半章。法律系与小说并行，压的方式变成了托举。",desc:"她留下了半章，也留下了自己。"},{id:"shiyu_bad",heroine:"林诗雨",title:"未 活 过",type:"BAD",note:"分支点：说出「也许她该消失一次」。一周后课桌空了——有些话第一次说就该想清楚。",desc:"她回过头，看见的依然没走过。"},{id:"xiazhi_good",heroine:"夏织",title:"终 点 线",type:"GOOD",note:"分支点：承诺陪她跑到终点线。11.8 秒——第二名，和有人等在终点。",desc:"有人等在终点。"},{id:"xiazhi_normal",heroine:"夏织",title:"第三名",type:"NORMAL",note:"分支点：先劝她治脚。留校复读一年，明年再战，这次有人等。",desc:"她拿了第三，留了下来。"},{id:"xiazhi_bad",heroine:"夏织",title:"一 个 人",type:"BAD",note:"分支点：说出「你自己就够了」。雨里那一跤，本可以有人在场。",desc:"她终于一个人了。"},{id:"sunian_good",heroine:"苏念",title:"挣",type:"GOOD",note:"分支点：看见紫里的人，说出「松手」。省展入口第一幅——《挣》。",desc:"她松开了手。"},{id:"sunian_normal",heroine:"苏念",title:"网 展",type:"NORMAL",note:"分支点：建议小范围网展。退了省展，但留言区每天都有「我也是」。",desc:"她在自己的网展开了个展。"},{id:"sunian_bad",heroine:"苏念",title:"按 住",type:"BAD",note:"分支点：说出「也许她不该出来」。画布翻了面，门关了三年。",desc:"她按住了自己。"},{id:"senior_shadow",heroine:"学姐",title:"看 见",type:"SIDE",note:"达成条件：学姐线全程。她仍是影子，但第一次被看见——看见本身就是解。",desc:"循环没有破，她也没有走；但这一次，她不再是没人看见的影子。"},{id:"true_unbroken",heroine:"真结局前章",title:"未 破 环",type:"LOOP ENDING",note:"达成条件：三线 GOOD 后进入真结局。差最后一步：合成「樱花信」。",desc:"你写下了回信，但循环仍在等待最后一步。"},{id:"true_end",heroine:"真结局",title:"樱 花 信",type:"TRUE",note:"达成条件：三线 GOOD + 合成樱花信。祭信 + 未寄信 = 打破循环的钥匙。",desc:"你替她回了一封信，也写下自己。"},{id:"afterword",heroine:"三人",title:"樱海以后",type:"AFTERWORD",note:"达成条件：真结局破环。信寄出以后——回信角、校刊、第二年春天。",desc:"信寄出以后，三个人各自继续往前走。"}],MOMENTS=[{id:"m_d1_shiyu",char:"shiyu",likes:3,text:`今天的樱花，从教室看出去像一片云。
我想我应该再多走一段路。`,likeAffection:{affection:{shiyu:1}},comments:[{text:"加油。",value:"c1",add:{affection:{shiyu:1}},personality:{brave:1}},{text:"你不写也没关系。",value:"c2",add:{affection:{shiyu:2}},personality:{kind:1}},{text:"（只看不评）",value:"c3"}]},{id:"m_d2_xiazhi",char:"xiazhi",likes:7,text:`今天又被训了。
但我知道自己在跑什么。这就够了。`,likeAffection:{affection:{xiazhi:1}},comments:[{text:"别太拼。",value:"c1",add:{affection:{xiazhi:1}},personality:{kind:1}},{text:"跑下去。",value:"c2",add:{affection:{xiazhi:1}},personality:{brave:1,active:1}}]},{id:"m_d2_sunian",char:"sunian",likes:1,text:`紫色。
又是紫色。
我什么都没画出来。`,likeAffection:{affection:{sunian:1}},comments:[{text:"那就歇会儿。",value:"c1",add:{affection:{sunian:1}},personality:{kind:1}},{text:"再画一笔试试。",value:"c2",add:{affection:{sunian:1}},personality:{active:1}},{text:"紫色也是颜色。",value:"c3",add:{affection:{sunian:2}},personality:{honest:1}}]},{id:"m_d3_group",char:"xiazhi",likes:12,text:`林诗雨和苏念跑到场边来接我。
我笑了一下，没让人看出来眼睛红了。
谢谢你们。`,likeAffection:{affection:{xiazhi:1,shiyu:1,sunian:1}},comments:[{text:"我们都在。",value:"c1",add:{affection:{xiazhi:1}},personality:{kind:2,honest:1}},{text:"你才是。",value:"c2",add:{affection:{xiazhi:1}},personality:{honest:1}}]},{id:"m_d4_shiyu",char:"shiyu",likes:5,text:`今天他来帮我排剧本。
他不知道，那一页的开场白我写了三遍。
他没看见，我也没让他看见。`,likeAffection:{affection:{shiyu:1}},comments:[{text:"我看见了。",value:"c1",add:{affection:{shiyu:2}},personality:{honest:2}},{text:"写得真好。",value:"c2",add:{affection:{shiyu:1}},personality:{kind:1}}]},{id:"m_d5_sunian",char:"sunian",likes:2,text:`画坏了。
但好像，画坏的那一刻我才知道我想画什么。`,likeAffection:{affection:{sunian:1}},comments:[{text:"那就重画。",value:"c1",add:{affection:{sunian:1}},personality:{brave:1,active:1}},{text:"坏也是好。",value:"c2",add:{affection:{sunian:2}},personality:{honest:1}}]}];window.MOMENTS=MOMENTS,window.CHARACTERS=CHARACTERS,window.PORTRAITS=PORTRAITS,window.KEYWORDS=KEYWORDS,window.CGS=CGS,window.MOMENTS=MOMENTS,(function(){"use strict";let S=!1;function D(){if(S)return;S=!0;const e=document.querySelector('meta[name="gayme-version"]')?.content||"",n=document.createElement("link");n.rel="stylesheet",n.id="font-core-css",n.href="css/fonts-core.css"+(e?`?v=${e}`:""),document.head.appendChild(n)}d(D,"loadCoreFont");let F=!1;function x(){if(F)return;F=!0,D();const e=document.querySelector('meta[name="gayme-version"]')?.content||"",n=document.createElement("link");n.rel="stylesheet",n.id="font-slices-css",n.href="css/fonts-extra.css"+(e?`?v=${e}`:""),document.head.appendChild(n)}d(x,"loadFontSlices"),window.__gaymeLoadCoreFont=D,window.__gaymeLoadFontSlices=x,document.addEventListener("pointerdown",x,{once:!0,passive:!0}),document.addEventListener("keydown",x,{once:!0});function A(){const e=d(()=>{(window.requestIdleCallback||(a=>setTimeout(a,200)))(D,{timeout:1500})},"run");if(document.readyState==="complete"){e();return}window.addEventListener("load",e,{once:!0})}d(A,"scheduleCoreFontPreload"),A(),setTimeout(D,8e3);function r(){const e=document.querySelector("link[data-async-css]");e&&e.media!=="all"&&(e.media="all")}d(r,"activateAppCss"),document.readyState==="loading"?document.addEventListener("DOMContentLoaded",r,{once:!0}):r(),document.addEventListener("load",e=>{if(e.target&&e.target.tagName==="IMG"){if(window.__gaymeStoryStarted){e.target.closest&&e.target.closest("#char-layer")&&window.__gaymeMark("story-first-image");return}window.__gaymeMark("first-image")}},!0);const Q=location.protocol==="https:"||["localhost","127.0.0.1","[::1]","::1"].includes(location.hostname);if(!("serviceWorker"in navigator)||!Q)return;let V=!!navigator.serviceWorker.controller,J=!1,U=null,H=!1;async function tt(){try{const e=await fetch("VERSION?ts="+Date.now(),{cache:"no-store"});if(!e.ok)return"";const n=(await e.text()).trim();return/^\d+\.\d+\.\d+$/.test(n)?n:""}catch{return""}}d(tt,"readLatestVersion");function C(e){let n=document.getElementById("sw-update-banner");if(!n){n=document.createElement("div"),n.id="sw-update-banner",n.setAttribute("role","status"),n.setAttribute("aria-live","polite"),n.style.cssText=["position:fixed","left:50%","bottom:calc(18px + env(safe-area-inset-bottom, 0px))","transform:translateX(-50%)","display:flex","flex-wrap:wrap","align-items:center","justify-content:center","gap:10px 14px","max-width:min(560px, calc(100vw - 32px))","padding:12px 16px","background:rgba(20,18,32,0.96)","border:1px solid rgba(255,200,220,0.5)","border-radius:12px","box-shadow:0 8px 28px rgba(0,0,0,0.45)","color:#ffd8e4","font-size:14px","line-height:1.5","letter-spacing:1px","z-index:10000"].join(";");const E=document.createElement("span");E.className="sw-update-text";const Z=document.createElement("button");Z.type="button",Z.dataset.action="later",Z.textContent="稍后",Z.setAttribute("aria-label","稍后处理更新"),Z.style.cssText=["flex:0 0 auto","padding:8px 12px","border:1px solid rgba(255,255,255,0.28)","border-radius:8px","background:transparent","color:#e8dce6","font:inherit","cursor:pointer"].join(";"),Z.addEventListener("click",()=>{n.hidden=!0,n.style.display="none"});const v=document.createElement("button");v.type="button",v.dataset.action="refresh",v.textContent="刷新",v.style.cssText=["flex:0 0 auto","padding:8px 14px","border:1px solid rgba(255,216,138,0.75)","border-radius:8px","background:rgba(255,216,138,0.12)","color:#ffd88a","font:inherit","cursor:pointer"].join(";"),v.addEventListener("click",()=>B()),n.append(E,Z,v),document.body.appendChild(n)}const a=n.querySelector(".sw-update-text");a&&(a.textContent=e?`有新版本 v${e}，点击刷新完成更新`:"有新版本，点击刷新完成更新");const m=n.querySelector('button[data-action="refresh"]');m&&(m.disabled=!1,m.textContent="刷新"),n.hidden=!1,n.style.display="flex"}d(C,"showUpdateBanner");async function B(){if(H)return;const e=document.querySelector('#sw-update-banner button[data-action="refresh"]');let n=U;try{const a=await navigator.serviceWorker.getRegistration();n=a&&a.waiting||n}catch{}if(!n){location.reload();return}H=!0,e&&(e.disabled=!0,e.textContent="更新中…");try{n.postMessage({type:"SKIP_WAITING"})}catch{H=!1,location.reload();return}setTimeout(()=>{H&&(H=!1,location.reload())},5e3)}d(B,"applyUpdate");async function $(){if(J)return;J=!0;const e=await tt();C(e)}d($,"notifyUpdate");async function z(){try{const e=await navigator.serviceWorker.register("sw.js");e&&typeof e.update=="function"&&setInterval(()=>e.update().catch(()=>{}),300*1e3),document.addEventListener("visibilitychange",()=>{!document.hidden&&e&&typeof e.update=="function"&&e.update().catch(()=>{})}),V&&e&&e.waiting&&(U=e.waiting,$()),e.addEventListener("updatefound",()=>{const n=e.installing;n&&n.addEventListener("statechange",()=>{n.state==="installed"&&(U=n,V&&$())})}),navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!V){V=!0;return}if(H){H=!1,location.reload();return}$()})}catch{}}d(z,"startServiceWorker");function R(){const e=d(()=>{z()},"run");typeof window.requestIdleCallback=="function"?window.requestIdleCallback(e,{timeout:2e3}):window.setTimeout(e,0)}d(R,"scheduleServiceWorker");const j={about:"js/ui/about-route.js"},b=Object.create(null);function O(e){const n=j[e];if(!n)return"";const a=window.__SAKURA_ASSET_BASE||"",m=document.querySelector('meta[name="gayme-version"]')?.content||"";return`${a}${n}${m?`?v=${m}`:""}`}d(O,"routeUrl"),window.__loadRoute=function(e){if(window.SakuraAbout&&e==="about")return Promise.resolve();if(b[e])return b[e];const n=O(e);return n?(b[e]=new Promise((a,m)=>{const E=document.createElement("script");E.src=n,E.async=!0,E.crossOrigin="anonymous",E.dataset.sakuraRoute=e,E.onload=()=>a(),E.onerror=()=>{b[e]=null,E.remove(),m(new Error(`路由模块加载失败：${e}`))},document.head.appendChild(E)}),b[e]):Promise.reject(new Error(`未知路由：${e}`))};let N=null;function G(){return window.AccountUI?Promise.resolve(window.AccountUI):N||(N=new Promise((e,n)=>{const a=document.createElement("script"),m=window.__SAKURA_ASSET_BASE||"",E=document.querySelector('meta[name="gayme-version"]')?.content||"";a.src=`${m}js/account.js${E?`?v=${E}`:""}`,a.async=!0,a.crossOrigin="anonymous",a.dataset.accountUi="1",a.onload=()=>{window.AccountUI?e(window.AccountUI):n(new Error("AccountUI 未挂载"))},a.onerror=()=>{N=null,a.remove(),n(new Error("账号模块加载失败"))},document.head.appendChild(a)}),N)}d(G,"loadAccount"),window.__loadAccount=G;function I(){navigator.connection&&navigator.connection.saveData||window.__loadRoute("about").catch(()=>{})}d(I,"prefetchAboutRoute"),window.setTimeout(I,0),window.__GAME_SW__={applyUpdate:B,get waiting(){return U},get reloadRequested(){return H},get hinted(){return J}},document.readyState==="complete"?R():addEventListener("load",R,{once:!0})})(),(function(){"use strict";const S={bg:"rgba(20,18,32,0.86)",primary:"#ffb8c8",accent:"#ffd8e4",dim:"rgba(255,216,228,0.55)"};let D=!1,F=0;const x=new Set;function A(){if(D)return;const C=`
.mg-overlay {
  position: fixed; inset: 0; z-index: 100;
  background: ${S.bg};
  backdrop-filter: blur(14px) saturate(1.2);
  -webkit-backdrop-filter: blur(14px) saturate(1.2);
  display: flex; align-items: center; justify-content: center;
  font-family: "Noto Serif SC", "Songti SC", "STSong", serif;
  color: ${S.accent};
  animation: mg-fade 0.3s ease;
}
@keyframes mg-fade { from { opacity: 0; } to { opacity: 1; } }
.mg-stage {
  width: 90%; max-width: 760px; padding: 24px;
  text-align: center; user-select: none;
}
.mg-skip {
  position: absolute; top: 18px; right: 18px;
  padding: 7px 18px; font-size: 13px; letter-spacing: 2px;
  color: ${S.accent}; background: rgba(255,184,200,0.12);
  border: 1px solid ${S.primary}; border-radius: 18px;
  cursor: pointer; font-family: inherit;
  transition: background .2s, transform .2s;
}
.mg-skip:hover { background: rgba(255,184,200,0.3); transform: translateY(-1px); }
.mg-title {
  font-size: 26px; letter-spacing: 6px;
  color: ${S.primary}; margin-bottom: 8px;
  text-shadow: 0 0 12px rgba(255,184,200,0.4);
}
.mg-hint {
  font-size: 13px; letter-spacing: 1px;
  color: ${S.dim}; margin-bottom: 22px;
}
.mg-timer {
  display: inline-block; min-width: 70px;
  font-size: 16px; color: ${S.accent};
  padding: 4px 14px; margin-bottom: 18px;
  border: 1px solid rgba(255,184,200,0.35);
  border-radius: 14px; background: rgba(255,184,200,0.06);
}
.mg-score {
  font-size: 14px; color: ${S.dim}; margin-top: 14px; letter-spacing: 1px;
}

/* —— 写作 —— */
.mg-poem {
  font-size: 34px; letter-spacing: 8px; line-height: 1.6;
  margin: 18px 0 26px; min-height: 1.6em;
}
.mg-poem .done { color: ${S.primary}; text-shadow: 0 0 10px rgba(255,184,200,0.5); }
.mg-poem .todo { color: rgba(255,216,228,0.35); }
.mg-poem .err { color: #ff8aa0; animation: mg-shake .3s; }
@keyframes mg-shake {
  0%,100% { transform: translateX(0); }
  25% { transform: translateX(-3px); }
  75% { transform: translateX(3px); }
}
.mg-input {
  width: 80%; max-width: 460px; padding: 12px 18px;
  font-size: 20px; text-align: center; letter-spacing: 4px;
  color: ${S.accent}; background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,184,200,0.4); border-radius: 14px;
  font-family: inherit; outline: none;
  transition: border-color .2s, box-shadow .2s;
}
.mg-input:focus {
  border-color: ${S.primary};
  box-shadow: 0 0 16px rgba(255,184,200,0.35);
}
.mg-input:focus-visible, .mg-skip:focus-visible {
  outline: 3px solid ${S.primary};
  outline-offset: 3px;
}

/* —— 跑步 —— */
.mg-arrow {
  font-size: 120px; line-height: 1; color: ${S.primary};
  text-shadow: 0 0 24px rgba(255,184,200,0.6);
  transition: transform .1s;
}
.mg-arrow.tap { transform: scale(1.15); }
.mg-arrow.wrong { color: #ff8aa0; animation: mg-shake .25s; }
.mg-combo {
  font-size: 18px; color: ${S.accent}; margin-top: 18px; letter-spacing: 2px;
}
.mg-combo b { color: ${S.primary}; font-size: 24px; margin: 0 4px; }

/* —— 涂色 —— */
.mg-paint-board {
  display: flex; flex-direction: column; gap: 28px; align-items: center;
}
.mg-paint-row { display: flex; gap: 22px; justify-content: center; }
.mg-target {
  width: 78px; height: 78px; border-radius: 14px;
  border: 2px dashed rgba(255,216,228,0.4);
  display: flex; align-items: center; justify-content: center;
  font-size: 12px; color: ${S.dim}; cursor: pointer;
  transition: border-color .2s, transform .2s;
}
.mg-target.sel { border-color: ${S.primary}; transform: scale(1.05); }
.mg-target.matched { border-style: solid; border-color: ${S.primary}; }
.mg-target.matched::after { content: "✓"; color: #fff; font-size: 28px; }
.mg-block {
  width: 78px; height: 78px; border-radius: 14px;
  border: 2px solid rgba(255,255,255,0.15); cursor: pointer;
  transition: transform .15s, box-shadow .15s, opacity .2s;
}
.mg-block:hover { transform: translateY(-3px); }
.mg-block.sel { transform: translateY(-6px); box-shadow: 0 6px 20px rgba(255,184,200,0.5); }
.mg-block.used { opacity: 0.25; pointer-events: none; }
.mg-paint-tip { font-size: 13px; color: ${S.dim}; letter-spacing: 1px; }
`,B=document.createElement("style");B.id="minigames-style",B.textContent=C,document.head.appendChild(B),D=!0}d(A,"injectStyles");function r(C,B,$){A();const z=document.createElement("div");z.className="mg-overlay";const R=`mg-title-${++F}`;z.setAttribute("role","dialog"),z.setAttribute("aria-modal","true"),z.setAttribute("aria-labelledby",R);const j=document.createElement("button");j.className="mg-skip",j.type="button",j.textContent="跳过这个玩法 ⏎",j.setAttribute("aria-label","跳过这个玩法并继续剧情"),z.appendChild(j);const b=document.createElement("div");b.className="mg-stage",z.appendChild(b);const O=document.createElement("div");O.className="mg-title",O.id=R,O.textContent=C,b.appendChild(O);const N=document.createElement("div");N.className="mg-hint",N.textContent=B,b.appendChild(N);const G=document.createElement("div");G.className="mg-timer",b.appendChild(G);const I=document.createElement("div");b.appendChild(I);const e=document.createElement("div");e.className="mg-score",b.appendChild(e),(document.getElementById("game")||document.body).appendChild(z);let n=!1,a=null;const m=d(()=>{n||$()},"cancel");function E(){n||(n=!0,x.delete(m),a?.finish(),z.remove())}return d(E,"cleanup"),x.add(m),a=window.GameLifecycle?.register(z,m)||null,j.addEventListener("click",()=>{n||(E(),$())}),z.addEventListener("keydown",Z=>{Z.key==="Escape"&&(Z.preventDefault(),Z.stopPropagation(),j.click())}),setTimeout(()=>{!n&&j.isConnected&&j.focus()},0),{overlay:z,stage:b,body:I,timer:G,scoreLine:e,cleanup:E}}d(r,"createOverlay");function Q(){Array.from(x).forEach(C=>C())}d(Q,"cancelAll");function V(C){return C=Math.round(C),Number.isFinite(C)||(C=0),C<0&&(C=0),C>100&&(C=100),C}d(V,"clampScore");function J(C,B,$,z){let R=B;const j=d(O=>O<10?"0"+O:""+O,"fmt");C.textContent="⏱ "+j(R)+"s";const b=setInterval(()=>{R--,R<0&&(R=0),C.textContent="⏱ "+j(R)+"s",$&&$(R),R<=0&&(clearInterval(b),z&&z())},1e3);return()=>clearInterval(b)}d(J,"startTimer");function U(){return new Promise(C=>{const B=["樱花落尽的春日","月落乌啼霜满天","春风又绿江南岸","落霞与孤鹜齐飞","人在天涯月如钩","一寸相思一寸灰","山有木兮木有枝"],$=B[Math.floor(Math.random()*B.length)];let z=!1;const{body:R,timer:j,scoreLine:b,cleanup:O}=r("写作 · 诗意","操作：在下方输入框打出屏幕显示的诗句 · 目标：15 秒内打对越多分越高 · 提示：不用等整句显示完，边看边打更快",()=>m(50)),N=document.createElement("div");N.className="mg-poem",R.appendChild(N);const G=document.createElement("input");G.className="mg-input",G.type="text",G.autocomplete="off",G.spellcheck=!1,G.placeholder="在此输入…",R.appendChild(G);let I=0,e=!1;function n(){let Z="";for(let v=0;v<$.length;v++)v<I?Z+=`<span class="done">${$[v]}</span>`:Z+=`<span class="todo">${$[v]}</span>`;N.innerHTML=Z,b.textContent=`已正确 ${I} / ${$.length} 字`}d(n,"render"),n();function a(){const Z=G.value;let v=0;for(let K=0;K<Z.length&&K<$.length&&Z[K]===$[K];K++)v++;v>I?(I=v,n(),I>=$.length&&m(100)):v<I&&(I=v,n())}d(a,"handleInput"),G.addEventListener("compositionstart",()=>{e=!0}),G.addEventListener("compositionend",()=>{e=!1,a()}),G.addEventListener("input",()=>{e||a()}),setTimeout(()=>G.focus(),50);function m(Z){if(z)return;z=!0,E();const v=V(Z);O(),C(v)}d(m,"finish");const E=J(j,15,null,()=>{const Z=I/$.length*100;m(Z)})})}d(U,"writing");function H(){return new Promise(C=>{let B=!1;const{body:$,timer:z,scoreLine:R,cleanup:j}=r("跑步 · 节奏","操作：按屏幕提示的方向键 ← 或 →（也可用键盘方向键） · 目标：跟着节奏按对，连击不断 · 提示：错一次 combo 清零，稳住比抢快更重要",()=>E(50)),b=document.createElement("div");b.className="mg-arrow",$.appendChild(b);const O=document.createElement("div");O.className="mg-combo",$.appendChild(O);let N=null,G=0,I=0,e=0;function n(){b.textContent=N==="ArrowLeft"?"←":"→",b.classList.remove("wrong"),b.classList.add("tap"),setTimeout(()=>b.classList.remove("tap"),100),O.innerHTML=`combo <b>${I}</b> · 累计 <b>${G}</b> · 最高 <b>${e}</b>`}d(n,"render");function a(){N=Math.random()<.5?"ArrowLeft":"ArrowRight",n()}d(a,"nextArrow");function m(v){B||v.key!=="ArrowLeft"&&v.key!=="ArrowRight"||(v.preventDefault(),v.key===N?(G++,I++,I>e&&(e=I),a()):(I=0,b.classList.add("wrong"),setTimeout(()=>{B||a()},180)))}d(m,"onKey"),document.addEventListener("keydown",m),a();function E(v){if(B)return;B=!0,document.removeEventListener("keydown",m),Z();const K=V(v);j(),C(K)}d(E,"finish");const Z=J(z,10,null,()=>{const v=G*8+e*2;E(v)})})}d(H,"running");function tt(){return new Promise(C=>{let B=!1;const{body:$,timer:z,scoreLine:R,cleanup:j}=r("涂色 · 匹配","操作：先点下方色块选中，再点上方目标框填入 · 目标：把每个目标框都填成与它一致的颜色 · 提示：先凑最像的那几个，剩下的颜色会自己排除",()=>v(50)),b=document.createElement("div");b.className="mg-paint-board",$.appendChild(b);const O=document.createElement("div");O.className="mg-paint-row",b.appendChild(O);const N=document.createElement("div");N.className="mg-paint-tip",N.textContent="↓ 点击色块，再点击对应目标 ↓",b.appendChild(N);const G=document.createElement("div");G.className="mg-paint-row",b.appendChild(G);let I=0,e=null;function n(){const L=Math.floor(Math.random()*360),q=55+Math.floor(Math.random()*25),et=60+Math.floor(Math.random()*15);return`hsl(${L}, ${q}%, ${et}%)`}d(n,"randomColor");function a(L){for(let q=L.length-1;q>0;q--){const et=Math.floor(Math.random()*(q+1));[L[q],L[et]]=[L[et],L[q]]}return L}d(a,"shuffle");function m(){O.innerHTML="",G.innerHTML="",e=null;const L=[n(),n(),n()],q=L.map(W=>({color:W,matched:!1,el:null})),et=a(L.map(W=>({color:W,used:!1,el:null})));q.forEach((W,Y)=>{const X=document.createElement("div");X.className="mg-target",X.style.background=W.color,X.textContent="目标 "+(Y+1),X.setAttribute("aria-label",`目标色块 ${Y+1}`),X.addEventListener("click",()=>Z(W)),W.el=X,O.appendChild(X)}),et.forEach(W=>{const Y=document.createElement("div");Y.className="mg-block",Y.style.background=W.color,Y.addEventListener("click",()=>E(W)),W.el=Y,G.appendChild(Y)})}d(m,"newRound");function E(L){B||L.used||(e&&e.el.classList.remove("sel"),e=L,L.el.classList.add("sel"))}d(E,"onBlockClick");function Z(L){B||L.matched||!e||(L.color===e.color?(L.matched=!0,e.used=!0,I++,L.el.classList.add("matched"),L.el.textContent="",L.el.style.background=L.color,e.el.classList.add("used"),e.el.classList.remove("sel"),e=null,R.textContent=`已匹配 ${I} 组`,[...O.children].every(q=>q.classList.contains("matched"))&&setTimeout(()=>{B||m()},200)):(e.el.classList.remove("sel"),e=null))}d(Z,"onTargetClick"),m();function v(L){if(B)return;B=!0,K();const q=V(L);j(),C(q)}d(v,"finish");const K=J(z,5,null,()=>{const L=I*15;v(L)})})}d(tt,"painting"),window.Minigames={writing:U,running:H,painting:tt,cancelAll:Q}})(),window.GAME_HELP={postcard:{how:"点击。依次挑选两枚明信片印记。",goal:"选出的两枚印记组合要对应一种心意。",tip:"不确定就选让你想起她画的那些东西。",last:"完成交互后点「寄出明信片」"},timeline:{how:"点击左侧事件，再点右侧时间槽，把它放进去。",goal:"全部事件按发生先后排对顺序。",tip:"先找最早与最晚的那件事，中间就好排了。",last:"完成交互后点「确认顺序」"},triage:{how:"点击左边一张纸条，再点右边对应的回信箱。",goal:"每张纸条归到正确的箱子。",tip:"看纸条在问什么，而不是写给谁。"},wall:{how:"点击纸条，选择它的去向（公开 / 交还 / 暂存）。",goal:"按每张纸条本人的意愿处理。",tip:"写了「可以公开」的才贴墙上。"},proofread:{how:"点击稿件中可疑的词句，标出错误。",goal:"挑出所有需要核对的地方。",tip:"有具体数字与绝对说法的最可疑。"},origami:{how:"按顺序点击四个折纸步骤。",goal:"折出与某张图相符的形状（先对四步再解释）。",tip:"顺序不同折出来的东西也不同。",last:"完成交互后点「成型解读」"},jigsaw:{how:"点击两块碎片交换位置。",goal:"让整幅图的碎片全部归位。",tip:"先固定角落和四边。",last:"完成交互后点「确认」"},mosaic:{how:"点击格子填入小方块，可选择颜色。",goal:"填成目标图案。",tip:"对照右上角的小图逐行填。",last:"完成交互后点「确认」"},weave:{how:"交替点选经线与纬线。",goal:"织出目标纹样。",tip:"一行经线、一列纬线交替着来。",last:"完成交互后点「确认」"},dye:{how:"调节三个染缸的浓度滑杆。",goal:"调出与目标色接近的颜色。",tip:"先定主色，再用另两色微调。",last:"完成交互后点「确认」"},stele:{how:"拖动碎片到正确位置。",goal:"碑文重新连成通顺的句子。",tip:"按断句的语感找相邻的字。",last:"完成交互后点「确认」"},palette:{how:"调节三原色的比例滑杆。",goal:"调出的颜色尽量接近目标色。",tip:"先看目标偏红还是偏蓝。",last:"完成交互后点「就这色」"},lantern:{how:"按顺序点击灯笼点亮。",goal:"还原她念出的点亮顺序。",tip:"记不住就跟着亮过的节奏默念。",last:"完成交互后点「确认」"},mirror:{how:"点击格子，让左半镜像到右半。",goal:"两侧图案完全对称。",tip:"从中间的对称轴向两边做。",last:"完成交互后点「确认」"},chess:{how:"点击棋子，再点目标格移动。",goal:"把指定的棋子走到目标位置。",tip:"一步一格，不能跳过障碍。",last:"完成交互后点「确认」"},flag:{how:"看描述，点击对应的那面旗。",goal:"选中与描述完全相符的一面。",tip:"红底白圆居中——颜色、形状、位置都要对上。",last:"完成交互后点「确认」"},drum:{how:"听一遍节奏，然后在鼓面上敲出同样的节奏。",goal:"敲出的节拍与目标一致。",tip:"先数清一共有几下。",last:"完成交互后点「确认」"},piano:{how:"点击琴键弹出旋律。",goal:"弹出她哼过的那段旋律。",tip:"听最高和最低的那个音，先找到它们。",last:"完成交互后点「完成」"},shadow:{how:"拖动桌上的小物体。",goal:"让它的影子与墙上轮廓重合。",tip:"先把影子的尖端对准轮廓的尖端。",last:"完成交互后点「确认」"},candle:{how:"拖动挡风板，挡住吹来的风。",goal:"守住烛火不被吹灭。",tip:"风从哪边来，板就挡在哪边。",last:"完成交互后点「结束」"},stamp:{how:"拖动旋转印章。",goal:"让印章图案与目标角度对齐。",tip:"先对齐印章的边线再看图案。",last:"完成交互后点「确认」"},astrolabe:{how:"分别调节三层环的刻度。",goal:"三层都对到目标刻度。",tip:"一层一层来，对好一层再动下一层。",last:"完成交互后点「确认」"},sandpaint:{how:"点击沙盘上的格子。",goal:"还原纸上的星图。",tip:"先点出星星的位置，再管沙的流向。",last:"完成交互后点「确认」"},kaleido:{how:"拖动旋转万花筒。",goal:"让内部图案对齐目标角度。",tip:"找一片最显眼的彩玻璃当参照。",last:"完成交互后点「确认」"},topo:{how:"在地图上点击海拔相近的点。",goal:"把同一海拔的点都点出来。",tip:"看数字：数值相同或非常接近的是一组。",last:"完成交互后点「确认」"},windmill:{how:"拖动旋转每个叶片。",goal:"所有叶片都正对风向。",tip:"四个叶片方向要一致。",last:"完成交互后点「确认」"},ripple:{how:"点击水面制造波纹。",goal:"让所有浮着的花瓣都被波纹碰到。",tip:"从最外圈的花瓣开始点。",last:"完成交互后点「确认」"},bottle:{how:"按住蓄力，松开投出瓶子。",goal:"让瓶子落在对岸。",tip:"太轻会落水，太重会飞过头。",last:"完成交互后点「确认」"},echoloc:{how:"点击发出声音，听回声，再点你估计的位置。",goal:"点出的位置尽量接近真实物体。",tip:"回声越早回来，东西越近。",last:"完成交互后点「确认」"},lens:{how:"拖动调节透镜焦距。",goal:"让光线汇聚到屏上的目标线。",tip:"光斑最小最亮的时候就是焦点。",last:"完成交互后点「确认」"},astronomy:{how:"拖动旋转星图盘。",goal:"让盘上的星象与今夜的星座对齐。",tip:"看题目给的线索，它提示了目标星座。",last:"完成交互后点「确认星象」"},wind:{how:"拖动调整船帆角度。",goal:"借风前进，尽量到达远处。",tip:"帆要迎着风来的方向斜一点。"},rain:{how:"听着雨滴落地的节奏，在窗台上按同样节奏点击。",goal:"点击尽量卡在雨滴落点的时间上。",tip:"先听两滴，找到间隔再开始点。"},constellation:{how:"依次点击星点连线。",goal:"连出题目描述的那个星座形状。",tip:"星点会记住顺序，点错可以重来。",last:"完成交互后点「解读星图」"},foggy:{how:"按住拖动，擦去玻璃上的雾。",goal:"用擦出的痕迹描出目标形状。",tip:"沿着轮廓慢慢擦，别急着涂满。",last:"完成交互后点「确认」"},kite:{how:"鼠标左右移动控制风筝方向。",goal:"把风筝牵引到指定高度。",tip:"风大时别猛拽线，稳住。",last:"完成交互后点「确认」"},orbit:{how:"在屏幕上点击，跟随移动的星点轨迹。",goal:"点得越贴合星轨越好。",tip:"提前一点点点下去。",last:"完成交互后点「确认」"},firefly:{how:"按住拖动光点靠近萤火虫。",goal:"把散开的萤火虫引回光圈。",tip:"一次引一只，别贪多。",last:"完成交互后点「确认」"},windchime:{how:"上下拖动四个铃片。",goal:"每个铃片对准一条目标高度线。",tip:"从最左边那个开始对。",last:"对好后点「敲击试音」听音确认"},starchart:{how:"按亮度从亮到暗依次点击星星连线。",goal:"连线顺序与亮度顺序一致。",tip:"最亮的那颗一定是第一个。",last:"完成交互后点「确认」"},eclipse:{how:"拖动月亮移动。",goal:"让月亮的影子恰好遮住那颗星。",tip:"看影子的边缘是否刚好切到星。",last:"完成交互后点「确认」"},celestial:{how:"拖动行星调整角度。",goal:"所有行星都转到目标角度。",tip:"每颗行星独立调整，转完一颗再下一颗。",last:"完成交互后点「确认」"},vane:{how:"拖动旋转风向标指针。",goal:"指针对准目标方位。",tip:"先转个大概，再看刻度微调。",last:"完成交互后点「确认」"},tarot:{how:"点击牌阵，抽三张牌。",goal:"抽出的牌组合对应一种解读。",tip:"跟着第一直觉点，牌不会错。",last:"完成交互后点「解读」"},dreamweave:{how:"拖动梦境碎片到画布，组成顺序。",goal:"拼出的顺序触发一种解读。",tip:"按你心里的故事顺序放。",last:"完成交互后点「解读梦境」"},stethoscope:{how:"跟随屏幕上的心跳节奏，一下一下点击。",goal:"点击尽量落在心跳窗口内。",tip:"看心跳波纹，波纹最亮时点。"},puzzle:{how:"拖动碎片拼合。",goal:"拼出完整的一封信。",tip:"先找带边缘的碎片。",last:"完成交互后点「解读拼图」"},perfume:{how:"从前调/中调/后调各选一种原料。",goal:"调出一种成型的香气。",tip:"同一调性的原料更容易配成。",last:"完成交互后点「解读香方」"},tea:{how:"调节水温与浸泡时间。",goal:"泡到目标的口感。",tip:"看提示里说的茶种，绿茶的合适温度更低。",last:"完成交互后点「奉茶」"},dice:{how:"点击掷出三枚骰子。",goal:"掷出符合线索的点数组合。",tip:"点数总和是关键。",last:"完成交互后点「解读」"},decode:{how:"拖动字符重排顺序。",goal:"排成一句通顺的话。",tip:"先找出句子的开头。",last:"完成交互后点「解读」"},rubbing:{how:"按住鼠标在纸上反复涂抹。",goal:"把整块纹理都拓出来。",tip:"用力均匀，慢慢移动。",last:"完成交互后点「完成拓印」"},collect:{how:"在飘落的文字里点击目标字。",goal:"收集到指定的那个字。",tip:"目标字会重复出现，别急。",last:"倒计时结束自动收尾"},focus:{how:"拖动调节焦距滑杆。",goal:"让画面变清晰，看清画中是什么。",tip:"模糊到清晰有个临界点，来回试。",last:"完成交互后点「确认焦距」"},scentmem:{how:"点击瓶子闻一闻，然后辨认哪些是之前闻过的。",goal:"把今天闻过的气味都选出来。",tip:"记住的顺序和出现的顺序不一定一致。",last:"完成交互后点「确认」"},tealeaf:{how:"拖动旋转茶杯。",goal:"让茶渍形成可读的图案。",tip:"慢慢转，图案会在某个角度显出来。",last:"完成交互后点「解读茶渍」"},sugar:{how:"拖动糖块到对应位置。",goal:"拼出完整的图案。",tip:"糖块数量刚好，不用留空。",last:"完成交互后点「确认」"},dial:{how:"点击数字键盘拨号。",goal:"拨出她重复过的那串号码。",tip:"她重复了一遍，注意数字之间的停顿。",last:"完成交互后点「拨号」"},chime:{how:"拖动调节钟摆角度，然后敲击。",goal:"让音与目标共振。",tip:"听到嗡的一声就是对准了。"},hourglass:{how:"点击翻转沙漏。",goal:"让沙在指定时刻正好落完。",tip:"在沙子剩一半的时候翻。",last:"完成交互后点「确认」"},lock:{how:"上下拖动数字轮拨出四位密码。",goal:"拨出线索指向的四位数字。",tip:"线索是「三月、七月、二日、九时」。",last:"完成交互后点「解锁」"},compass:{how:"拖动罗盘指针。",goal:"指针对准风来的方向。",tip:"看旗帜或树梢的偏向。",last:"完成交互后点「确认」"},telegraph:{how:"听完电报，从字母里选出你听到的那个。",goal:"选对电报编码对应的字母。",tip:"长音与短音的组合就是字母。",last:"完成交互后点「确认」"},balance:{how:"拖动物品放到天平左右两端。",goal:"让天平保持平衡。",tip:"先放最重的那块当基准。",last:"完成交互后点「确认」"},pendulum:{how:"钟摆经过目标位置时点「停」。",goal:"停在目标位置上。",tip:"在快到目标位置时提前一点点按。"},metronome:{how:"节拍器每响一次，就点一次「同步」。",goal:"点击尽量与响声重合。",tip:"闭上眼用耳朵听比用眼睛看准。"},tuning:{how:"拖动调节每根弦的张力。",goal:"三根弦都调到目标音高。",tip:"太紧会断，慢慢加。",last:"完成交互后点「确认」"},abacus:{how:"点击算珠上下拨动。",goal:"每档珠子的数量等于目标数。",tip:"一档一档对，最后统一检查。",last:"完成交互后点「确认」"},gear:{how:"拖动旋转每个齿轮。",goal:"所有标记齿都对齐顶部。",tip:"标记齿通常有一个凸起或颜色不同。",last:"完成交互后点「确认」"},sundial:{how:"拖动旋转日晷指针。",goal:"让影子的刻度对齐目标时间。",tip:"影子指向的刻度就是答案。",last:"完成交互后点「确认」"},clepsydra:{how:"点击放水，在目标时刻点「停」。",goal:"让水位停在目标刻度。",tip:"看侧面刻度的位置，别只看数字。",last:"完成交互后点「确认」"},doodle:{how:"在画布上按住拖动涂鸦，可换颜色。",goal:"随便画，画完点「完成」——它会读你的情绪。",tip:"画得越放得开，读出来的情绪越清楚。"},collage:{how:"点击或拖动词语到画布上，拼成一句诗。",goal:"至少放两个词，然后点「完成」。",tip:"意象越丰富，评价越高。"},photo:{how:"拖动取景框对准画面，然后按快门。",goal:"把重要的人物或景物框进去。",tip:"取景框中心对准目标，构图分更高。"},rhythm:{how:"按屏幕上的节拍点击（或按空格）。",goal:"点击尽量卡在节拍上。",tip:"先听两拍再开始。",last:"节拍走完自动出结果，无需点按钮"},scent:{how:"点击气味卡片，闻一闻收下。",goal:"至少要细闻规定数量的气味。",tip:"全部闻完再点「继续」。",last:"完成交互后点「继续」"},silenceChoice:{how:"在倒计时内点击一个选项；不选就是沉默。",goal:"选择，或者接受沉默的结果。",tip:"沉默也是一种回答。"},touch:{how:"点击立绘上的可触碰部位。",goal:"触碰规定的部位数量后，点「收回手」。",tip:"每个部位都有一句话。",last:"触碰够了点「（你收回手。）」按钮"},temperature:{how:"拖动滑杆调节温度，然后点「就这样」。",goal:"选一个你觉得此刻合适的温度。",tip:"没有标准答案，跟着感觉走。",last:"完成交互后点「就这样」"},handwriting:{how:"点击一种笔迹。",goal:"选一种符合你此刻心情的笔迹。",tip:"把鼠标停在上面可以预览效果。",last:"选好点「确定」"},spectrum:{how:"在坐标系里点选或拖动。",goal:"把此刻的心情落在合适的位置，然后点「确定」。",tip:"横轴是愉悦程度，纵轴是起伏程度。",last:"完成交互后点「确定」"},timecapsule:{how:"在输入框里用键盘打一句话。",goal:"写给未来的自己——明天它会重新出现。",tip:"写得具体一点，未来的你会更认得出来。",last:"完成交互后点「封存」"},fold:{how:"按顺序点击折痕，把信纸折起来。",goal:"折成她教的那种折法。",tip:"不同折法表达不同的心意。",last:"完成交互后点「解读折痕」"},mimic:{how:"按住麦克风或按提示的节奏模仿她说话的语气。",goal:"模仿得越像，评价越高。",tip:"注意句尾的上扬。",last:"完成交互后点「就这样」"},season:{how:"拖动滑杆切换四季。",goal:"停在藏着那句话的那个季节。",tip:"她说过的季节，就在前面某句里。",last:"完成交互后点「就选这个季节」"},breath:{how:"跟着屏幕上的呼吸节拍按住/松开。",goal:"呼吸节奏与引导一致。",tip:"吸气到顶、呼气到底，别抢拍。"},reflection:{how:"拖动下半张图。",goal:"让倒影与上半张完全对齐。",tip:"先对齐最明显的边缘。",last:"完成交互后点「确定对齐」"},lightdraw:{how:"按住鼠标在暗处拖动。",goal:"让光点连成她说的图案。",tip:"慢一点，光会留着。",last:"完成交互后点「收光」"},pulse:{how:"跟着她脉搏的节奏点击。",goal:"让点击节奏与脉搏同步。",tip:"数着她的节拍点，别数自己的。"}},window.SakuraPanels=function(S){"use strict";let D="dialog",F=null;const{el:x,state:A,Saves:r,SCRIPT:Q,applyUiSettings:V,GAME_CHANGELOG:J,CGS:U,ENDINGS:H,KEYWORDS:tt,applyAdd:C,applySet:B,updateHeartBar:$,cgArt:z,openCgViewer:R,showChoices:j,showLetter:b,triggerEcho:O,importSlotFromFile:N,fadeBgm:G,createDefaultVariables:I,COMPOSE_RECIPES:e,MOMENTS:n,escapeHtml:a,flashHint:m,playSfx:E,gotoNode:Z,backToTitle:v,newGame:K,closeOverlay:L,openOverlay:q,snapshot:et,quickSave:W,saveToSlot:Y,loadFromSlot:X,removeActiveInteractionLayers:Zt,startAfterword:At,hasAllGoodEndings:Bt,isTrueEndUnlocked:zt,GAME_VERSION:ut,updateInboxBadge:xt,playBgmForScene:mt,stopBgm:wt,setSfxVolume:at,setBgmVolume:rt,sfxGain:lt,stopParticles:bt,bgmAudioEl:nt,bgmGain:st,bgmVolume:It,particles:Tt,playTickAt:vt,updateParticles:ct}=S,Ot=d(t=>S[t],"get");function ot(t){let f="";for(let o=0;o<9;o++){const i=r.data.slots[o],p=o===0;i?f+=`<div class="save-slot" data-slot="${o}">
          <div class="slot-no">${o+1}</div>
          <div class="slot-info">
            <div class="slot-title">${a(i.name||i.sceneLabel||"未知场景")}${p?" · 快存":""}</div>
            <div class="slot-meta">${r.formatTime(i.timestamp)} · ${a(i.dialogPreview||"")}</div>
          </div>
          <div class="slot-actions">
            ${t==="save"?`<button data-act="save" data-slot="${o}">覆盖</button>`:`<button data-act="load" data-slot="${o}">读取</button>`}
            <button data-act="rename" data-slot="${o}">命名</button>
            <button data-act="export" data-slot="${o}">导出</button>
            <button data-act="del" data-slot="${o}">删除</button>
          </div>
        </div>`:f+=`<div class="save-slot" data-slot="${o}">
          <div class="slot-no">${o+1}</div>
          <div class="slot-info">
            <div class="slot-title">${p?"快存槽":"空槽位"}</div>
            <div class="slot-meta slot-empty">— 空 —</div>
          </div>
          <div class="slot-actions">${t==="save"?`<button data-act="save" data-slot="${o}">存档</button>`:""}<button data-act="import" data-slot="${o}">导入</button></div>
        </div>`}x.overlayBody.innerHTML=f,x.overlayBody.querySelectorAll("button[data-act]").forEach(o=>{o.onclick=i=>{i.stopPropagation();const p=parseInt(o.dataset.slot),h=o.dataset.act;if(h==="save")Y(p);else if(h==="load")X(p);else if(h==="rename"){const l=r.load(p),s=window.prompt("为该存档命名（留空则清除）",l?.name||"");s!==null&&r.renameSave(p,s)&&(ot(t),m("已命名"))}else if(h==="export"){const l=r.exportSlot(p);if(!l){m("该槽位没有存档");return}const s=new Blob([JSON.stringify(l,null,2)],{type:"application/json"}),u=URL.createObjectURL(s),w=document.createElement("a");w.href=u,w.download=`sakura-save-slot${p+1}.json`,w.click(),setTimeout(()=>URL.revokeObjectURL(u),1e3),m(`已导出槽位 ${p+1}`)}else h==="import"?N(p,t):h==="del"&&(r.deleteSave(p)?(ot(t),m("已删除")):m("删除失败：浏览器存储不可用"))}})}d(ot,"renderSaveSlots");function kt(){const t=r.settings;x.overlayBody.innerHTML=`
      <div class="config-row">
        <label>文字速度（越小越快）</label>
        <input type="range" id="cfg-textspeed" min="5" max="80" value="${a(String(t.textSpeed))}">
        <span id="cfg-textspeed-val" style="color:#ffb8c8;width:50px;">${a(String(t.textSpeed))}ms</span>
      </div>
      <div class="config-row">
        <label>自动模式延迟</label>
        <input type="range" id="cfg-autodelay" min="500" max="4000" step="100" value="${a(String(t.autoDelay))}">
        <span id="cfg-autodelay-val" style="color:#ffb8c8;width:70px;">${a(String(t.autoDelay))}ms</span>
      </div>
      <div class="config-row"><label>粒子特效</label>
        <select id="cfg-particles"><option value="true" ${t.particles?"selected":""}>开启</option><option value="false" ${t.particles?"":"selected"}>关闭</option></select>
      </div>
      <div class="config-row"><label>减少动效</label>
        <select id="cfg-reducemotion"><option value="true" ${t.reduceMotion?"selected":""}>开启</option><option value="false" ${t.reduceMotion?"":"selected"}>关闭</option></select>
      </div>
      <div class="config-row"><label>界面模糊</label>
        <select id="cfg-blur">
          <option value="auto" ${t.blurAuto!==!1?"selected":""}>自动（低配关闭）</option>
          <option value="on" ${t.blurAuto===!1&&t.blurEffects!==!1?"selected":""}>始终开启</option>
          <option value="off" ${t.blurAuto===!1&&t.blurEffects===!1?"selected":""}>始终关闭</option>
        </select>
      </div>
      <div class="config-row">
        <label>界面字号</label>
        <input type="range" id="cfg-fontscale" min="0.9" max="1.3" step="0.05" value="${a(String(t.fontScale??1))}">
        <span id="cfg-fontscale-val" style="color:#ffb8c8;width:40px;">${Math.round((t.fontScale??1)*100)}%</span>
      </div>
      <div class="config-row"><label>背景音乐</label>
        <select id="cfg-bgm"><option value="true" ${t.bgm?"selected":""}>开启</option><option value="false" ${t.bgm?"":"selected"}>关闭</option></select>
      </div>
      <div class="config-row">
        <label>音效音量</label>
        <input type="range" id="cfg-sfxvolume" min="0" max="1" step="0.1" value="${a(String(t.sfxVolume??.6))}">
        <span id="cfg-sfxvolume-val" style="color:#ffb8c8;width:40px;">${Math.round((t.sfxVolume??.6)*100)}%</span>
        <button id="cfg-sfx-test" type="button" class="config-sfx-test" aria-label="试听音效">▶ 试听</button>
      </div>
      <div class="config-row">
        <label>背景音乐音量</label>
        <input type="range" id="cfg-bgmvolume" min="0" max="1" step="0.1" value="${a(String(t.bgmVolume??.4))}">
        <span id="cfg-bgmvolume-val" style="color:#ffb8c8;width:40px;">${Math.round((t.bgmVolume??.4)*100)}%</span>
      </div>
      <div class="config-row">
        <label style="color:#ff8888;">清空所有存档与图鉴</label>
        <button id="cfg-clear" style="padding:8px 16px;background:rgba(255,80,80,0.4);border:1px solid rgba(255,100,100,0.6);border-radius:8px;color:#fff;cursor:pointer;font-family:inherit;">清空</button>
      </div>
      <div class="config-row config-data-actions">
        <label>数据备份</label>
        <div>
          <button id="cfg-export" type="button">导出 JSON</button>
          <button id="cfg-import" type="button">导入 JSON</button>
          <input id="cfg-import-file" type="file" accept="application/json,.json" hidden>
        </div>
      </div>
      <div class="config-row"><label style="color:rgba(255,200,220,0.6);">已通关周目数</label><span style="color:#ffb8c8;">${A.playCount}</span></div>
      <div class="config-account-section" id="cfg-account"></div>
    `;const f=document.getElementById("cfg-textspeed"),o=document.getElementById("cfg-textspeed-val");f.oninput=()=>{o.textContent=f.value+"ms",r.updateSetting("textSpeed",parseInt(f.value))};const i=document.getElementById("cfg-autodelay"),p=document.getElementById("cfg-autodelay-val");i.oninput=()=>{p.textContent=i.value+"ms",r.updateSetting("autoDelay",parseInt(i.value))},document.getElementById("cfg-particles").onchange=c=>{r.updateSetting("particles",c.target.value==="true"),r.settings.particles?A.currentBg&&ct(A.currentBg):bt()},document.getElementById("cfg-reducemotion").onchange=c=>{r.updateSetting("reduceMotion",c.target.value==="true"),V(),A.currentBg&&ct(A.currentBg)},document.getElementById("cfg-blur").onchange=c=>{const M=c.target.value;M==="auto"?(r.updateSetting("blurAuto",!0),r.updateSetting("blurEffects",!0)):(r.updateSetting("blurAuto",!1),r.updateSetting("blurEffects",M==="on")),V()},document.getElementById("cfg-bgm").onchange=c=>{r.updateSetting("bgm",c.target.value==="true"),r.settings.bgm&&A.currentBg?mt(A.currentBg):wt()};const h=document.getElementById("cfg-sfxvolume"),l=document.getElementById("cfg-sfxvolume-val");h.oninput=()=>{const c=parseFloat(h.value);l.textContent=Math.round(c*100)+"%",r.updateSetting("sfxVolume",c),typeof at=="function"?at(c):lt&&(lt.gain.value=c)};const s=document.getElementById("cfg-sfx-test");s&&(s.onclick=()=>E("letter")),h.onchange=()=>{(r.settings.sfxVolume??.6)>0&&E("letter")};const u=document.getElementById("cfg-bgmvolume"),w=document.getElementById("cfg-bgmvolume-val");u.oninput=()=>{const c=parseFloat(u.value);w.textContent=Math.round(c*100)+"%",r.updateSetting("bgmVolume",c),typeof rt=="function"?rt(c):(st&&(st.gain.value=c),nt&&(nt.volume=c))};const k=document.getElementById("cfg-fontscale"),T=document.getElementById("cfg-fontscale-val");k.oninput=()=>{const c=parseFloat(k.value);T.textContent=Math.round(c*100)+"%",r.updateSetting("fontScale",c),V()},document.getElementById("cfg-export").onclick=()=>{const c=r.exportData(),M=new Blob([JSON.stringify(c,null,2)],{type:"application/json"}),_=URL.createObjectURL(M),P=document.createElement("a");P.href=_,P.download=`sakura-letters-backup-${new Date().toISOString().slice(0,10)}.json`,P.click(),setTimeout(()=>URL.revokeObjectURL(_),0),m(c.incompleteKeys&&c.incompleteKeys.length?"备份不完整：部分本地数据无法读取":"备份已导出")};const y=document.getElementById("cfg-import-file");document.getElementById("cfg-import").onclick=()=>y.click(),y.onchange=()=>{const c=y.files?.[0];if(!c)return;const M=new FileReader;M.onload=()=>{try{const _=JSON.parse(M.result);if(!r.importData(_))throw new Error("invalid backup");A.playCount=r.getFlag("playCount",0),A.loopCount=r.getFlag("loopCount",0),A.inGame&&(L(),v(),m("备份已导入，请点「继续游戏」恢复"))}catch{m("导入失败：备份格式无效或存储不可用")}finally{y.value=""}},M.readAsText(c)},document.getElementById("cfg-clear").onclick=()=>{const c=typeof window.AccountUI=="object"?window.AccountUI.state:null,M=!!(c&&c.me&&c.cloud);if(confirm(M?`确定清空本机所有存档、图鉴、CG、关键词、合成、记忆和设置吗？此操作不可撤销。

云端存档不会被删除。自动同步会随之暂停，避免新开局的空存档把它覆盖掉。`:"确定清空所有存档、图鉴、CG、关键词、合成、记忆和设置吗？此操作不可撤销。")){if(!r.clearAll()){m("清空失败：浏览器存储不可用");return}A.playCount=0,A.visitedNodes={},A.loopCount=0,A.variables=I(),typeof window.AccountUI?.onLocalCleared=="function"&&window.AccountUI.onLocalCleared(),m(M?"已清空本机存档；自动同步已暂停，云端存档未动":"已清空"),L()}};const g=d(()=>{if(!window.AccountUI||typeof window.AccountUI.mount!="function")return;const c=document.getElementById("cfg-account");c&&x.overlayTitle.textContent==="设置"&&window.AccountUI.mount(c)},"mountAccount");window.AccountUI?g():typeof window.__loadAccount=="function"&&window.__loadAccount().then(g).catch(()=>{})}d(kt,"renderConfig");function it(){const t=r.getLetters(),f=Object.entries(t).filter(([i])=>String(i).startsWith("echo:")).map(([i,p])=>({id:i,answers:p.answers||p,ts:p.ts})),o=`<div style="display:flex;gap:8px;margin-bottom:12px;">
      <button data-tab="dialog" style="flex:1;padding:8px;background:${D==="dialog"?"rgba(180,80,120,0.7)":"rgba(255,255,255,0.08)"};border:1px solid rgba(255,200,220,0.3);border-radius:8px;color:#ffd8e4;cursor:pointer;font-family:inherit;">对话</button>
      <button data-tab="echo" style="flex:1;padding:8px;background:${D==="echo"?"rgba(180,80,120,0.7)":"rgba(255,255,255,0.08)"};border:1px solid rgba(255,200,220,0.3);border-radius:8px;color:#ffd8e4;cursor:pointer;font-family:inherit;">回响${f.length?` (${f.length})`:""}</button>
    </div>`;if(D==="echo"){f.length?x.overlayBody.innerHTML=o+f.slice().sort((i,p)=>p.ts-i.ts).map(i=>{const p=String(i.id).slice(5),h=Q[p],l=h?(h.text||"").slice(0,24)+"…":p,s=i.answers&&(i.answers.text||i.answers.content)||JSON.stringify(i.answers||"");return`<div class="history-entry">
            <div class="h-speaker">你的选择 · ${a(l)}</div>
            <div class="h-text">${a(s)}</div>
          </div>`}).join(""):x.overlayBody.innerHTML=o+'<div style="text-align:center;color:rgba(255,255,255,0.62);padding:40px;">还没有留下选择——你的每一次回答，都会在这里留下回响</div>',x.overlayBody.querySelectorAll("button[data-tab]").forEach(i=>{i.onclick=()=>{D=i.dataset.tab,it()}});return}A.history.length?x.overlayBody.innerHTML=o+A.history.slice().reverse().map(i=>`<div class="history-entry">
          <div class="h-speaker">${a(i.speaker)}</div>
          <div class="h-text">${a(i.text)}</div>
        </div>`).join(""):x.overlayBody.innerHTML=o+'<div style="text-align:center;color:rgba(255,255,255,0.62);padding:40px;">暂无历史记录</div>',x.overlayBody.querySelectorAll("button[data-tab]").forEach(i=>{i.onclick=()=>{D=i.dataset.tab,it()}})}d(it,"renderHistory");function Ct(){const t=Object.keys(Q).length,f=Object.keys(A.visitedNodes).length,o=H.filter(y=>r.isEndingUnlocked(y.id)).length,i=r.getCGs().length,p=r.getKeywords().length,h=r.getComposed().length,l=r.getMemories().length,s=Object.keys(tt).length,u=(window.COMPOSE_RECIPES||[]).length,w=r.getStats().playMs+(A.inGame?Math.max(0,Date.now()-vt):0),k=d(y=>{const g=Math.floor(y/6e4),c=Math.floor(g/60);return c>0?`${c} 时 ${g%60} 分`:`${g} 分`},"fmtMs"),T=[["剧情进度",`${f} / ${t}`,t?f/t:null],["结局收集",`${o} / ${H.length}`,H.length?o/H.length:null],["CG 收集",`${i} / ${U.length}`,U.length?i/U.length:null],["关键词",`${p} / ${s}`,s?p/s:null],["合成回忆",`${h} / ${u}`,u?h/u:null],["记忆片段",`${l} 条`,null],["游玩周目",`第 ${A.playCount||1} 周目`,null],["累计时长",k(w),null]];x.overlayBody.innerHTML=T.map(([y,g,c])=>`
      <div style="margin-bottom:12px;padding:14px 18px;background:linear-gradient(135deg, rgba(80,40,100,0.22), rgba(40,30,60,0.35));border:1px solid rgba(255,200,220,0.25);border-radius:12px;">
        <div style="display:flex;justify-content:space-between;align-items:baseline;">
          <span style="font-size:14px;color:#ffd8e4;letter-spacing:3px;">${y}</span>
          <span style="font-size:14px;color:#ffb8c8;">${g}</span>
        </div>
        ${c===null?"":`<div style="height:8px;margin-top:8px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
          <div style="height:100%;width:${Math.round(c*100)}%;background:linear-gradient(90deg,#ffb8c8,#c8a8e0);border-radius:4px;"></div>
        </div>`}
      </div>`).join("")}d(Ct,"renderStats");function Lt(){const t=H.filter(o=>r.isEndingUnlocked(o.id)).length,f=`<div style="margin-bottom:16px;padding:14px 18px;background:linear-gradient(135deg, rgba(80,40,100,0.22), rgba(40,30,60,0.35));border:1px solid rgba(255,200,220,0.25);border-radius:12px;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
        <span style="font-size:14px;color:#ffd8e4;letter-spacing:3px;">✦ 结局收集</span>
        <span style="font-size:13px;color:#ffb8c8;">${t} / ${H.length}</span>
      </div>
      <div style="height:8px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
        <div style="height:100%;width:${Math.round(t/H.length*100)}%;background:linear-gradient(90deg,#ffb8c8,#c8a8e0);border-radius:4px;"></div>
      </div>
    </div>`;x.overlayBody.innerHTML=f+'<div class="gallery-grid">'+H.map(o=>{const i=r.isEndingUnlocked(o.id);return`<div class="gallery-card ${i?"unlocked":"locked"}">
        <div class="g-type">${o.type} · ${o.heroine}</div>
        <div class="g-title">${i?o.title:"？？？？"}</div>
        <div class="g-desc">${i?o.desc:"尚未解锁"}</div>
        ${i&&o.note?`<div style="margin-top:6px;font-size:11px;line-height:1.6;color:rgba(255,216,228,0.55);">${a(o.note)}</div>`:""}
      </div>`}).join("")+"</div>"}d(Lt,"renderGallery");function dt(){if(window.SakuraAbout){window.SakuraAbout.mount(x.overlayBody,{GAME_VERSION:ut,GAME_CHANGELOG:J,state:A,escapeHtml:a,renderPersonalityCard:ht});return}x.overlayBody.innerHTML='<div data-about-loading style="text-align:center;padding:80px 10px;color:rgba(255,200,220,0.65);letter-spacing:2px;">正在准备关于页…</div>';const t=window.__loadRoute;if(typeof t!="function"){x.overlayBody.innerHTML='<div style="text-align:center;padding:80px 10px;color:rgba(255,200,220,0.65);">关于页加载失败，请刷新重试。</div>';return}t("about").then(()=>{x.overlayTitle.textContent==="关于"&&x.overlayBody.querySelector("[data-about-loading]")&&dt()}).catch(()=>{x.overlayTitle.textContent==="关于"&&(x.overlayBody.innerHTML='<div style="text-align:center;padding:80px 10px;color:rgba(255,200,220,0.65);">关于页加载失败，请检查网络后重试。</div>')})}d(dt,"renderAbout");function ft(){const t=r.getKeywords(),f=r.getComposed(),o=r.getMemories().slice().sort((y,g)=>(g.ts||0)-(y.ts||0)),i=t.concat(f),p=(window.COMPOSE_RECIPES||[]).filter(y=>i.includes(y.a)&&i.includes(y.b)),h=Object.keys(tt).length,l=(window.COMPOSE_RECIPES||[]).length;let u=`<div style="margin-bottom:16px;padding:14px 18px;background:linear-gradient(135deg, rgba(80,40,100,0.22), rgba(40,30,60,0.35));border:1px solid rgba(255,200,220,0.25);border-radius:12px;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
        <span style="font-size:14px;color:#ffd8e4;letter-spacing:3px;">✦ 收集进度</span>
        <span style="font-size:13px;color:#ffb8c8;">关键词 ${t.length}/${h} · 合成 ${f.length}/${l} · 记忆 ${o.length} 段</span>
      </div>
      <div style="height:8px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
        <div style="height:100%;width:${Math.round((t.length+f.length)/(h+l)*100)}%;background:linear-gradient(90deg,#ffb8c8,#c8a8e0);border-radius:4px;"></div>
      </div>
    </div>`;p.length>0&&(u+=`<div style="margin-bottom:24px;padding:18px;background:linear-gradient(135deg, rgba(80,40,100,0.25), rgba(40,30,60,0.4));border:1px solid rgba(255,200,220,0.3);border-radius:14px;">
        <div style="font-size:16px;color:#ffd8e4;letter-spacing:4px;margin-bottom:14px;">✦ 关键词合成台</div>
        <div style="font-size:12px;color:rgba(255,200,220,0.6);margin-bottom:16px;letter-spacing:1px;">将两个关键词融合，得到新的概念。合成产物可作为隐藏对话选项。</div>
        <div class="compose-list" style="display:flex;flex-direction:column;gap:10px;">`,p.forEach(y=>{const g=f.includes(y.result);u+=`<div class="compose-item" style="display:flex;align-items:center;gap:14px;padding:10px 14px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,200,220,0.15);border-radius:10px;">
          <span style="padding:4px 12px;background:rgba(168,197,232,0.2);border-radius:6px;color:#a8c5e8;font-size:13px;">${y.a}</span>
          <span style="color:rgba(255,200,220,0.66);">＋</span>
          <span style="padding:4px 12px;background:rgba(240,184,120,0.2);border-radius:6px;color:#f0b878;font-size:13px;">${y.b}</span>
          <span style="color:rgba(255,200,220,0.66);">→</span>
          <span style="padding:4px 12px;background:${g?"rgba(255,216,138,0.25)":"rgba(255,255,255,0.06)"};border-radius:6px;color:${g?"#ffd88a":"rgba(255,255,255,0.5)"};font-size:13px;font-weight:600;">${g?y.resultName:"？？？？"}</span>
          ${g?'<span style="font-size:11px;color:rgba(255,200,220,0.66);letter-spacing:2px;">已合成</span>':`<button class="compose-btn" data-a="${y.a}" data-b="${y.b}" data-result="${y.result}" data-result-name="${y.resultName}" style="padding:6px 14px;background:rgba(180,80,120,0.4);border:1px solid rgba(255,200,220,0.5);border-radius:6px;color:#ffd8e4;cursor:pointer;font-family:inherit;font-size:12px;letter-spacing:2px;">合成</button>`}
        </div>`}),u+="</div></div>"),f.length>0&&(u+=`<div style="margin-bottom:24px;">
        <div style="font-size:14px;color:#ffd88a;letter-spacing:4px;margin-bottom:12px;">✦ 已合成概念</div>
        <div class="gallery-grid">`,f.forEach(y=>{const g=(window.COMPOSE_RECIPES||[]).find(_=>_.result===y),c=g?g.resultName:y,M=g?g.desc:"未知的概念。";u+=`<div class="gallery-card unlocked" style="background:linear-gradient(135deg, rgba(255,216,138,0.18), rgba(216,144,90,0.18));border-color:rgba(255,220,150,0.5);">
          <div class="g-type" style="color:#ffd88a;">合成概念</div>
          <div class="g-title" style="color:#ffe8c0;">${a(c)}</div>
          <div class="g-desc">${a(M)}</div>
        </div>`}),u+="</div></div>");const w=r.getMemories();w.length>0&&(u+=`<div style="margin-bottom:24px;">
        <div style="font-size:14px;color:#c8a8e0;letter-spacing:4px;margin-bottom:12px;">✦ 记忆片段（循环保留）</div>
        <div class="gallery-grid">`,w.forEach(y=>{u+=`<div class="gallery-card unlocked" style="background:linear-gradient(135deg, rgba(200,168,224,0.18), rgba(140,100,180,0.18));border-color:rgba(200,168,224,0.5);">
          <div class="g-type" style="color:#c8a8e0;">记忆</div>
          <div class="g-title" style="color:#e8d8f0;">${a(y.title||y.id)}</div>
          <div class="g-desc">${a(y.text.slice(0,50))}${y.text.length>50?"…":""}</div>
        </div>`}),u+="</div></div>"),u+='<div style="font-size:14px;color:#ffd8e4;letter-spacing:4px;margin-bottom:12px;">✦ 已发现关键词</div><div class="gallery-grid">';const k={normal:"",rare:"稀有",hidden:"隐藏"},T={normal:"rgba(255,255,255,0.35)",rare:"#c8a8e0",hidden:"#ffd88a"};u+=Object.entries(tt).map(([y,g])=>{const c=typeof g=="string"?g:g.desc,M=typeof g=="string"?"normal":g.rarity||"normal",_=t.includes(y),P=k[M]?`<span style="font-size:10px;color:${T[M]};border:1px solid ${T[M]};border-radius:4px;padding:1px 5px;margin-left:6px;">${k[M]}</span>`:"";return`<div class="gallery-card ${_?"unlocked":"locked"}">
        <div class="g-type">关键词${P}</div>
        <div class="g-title">${_?y:"？？？？"}</div>
        <div class="g-desc">${_?a(c):"尚未发现"}</div>
      </div>`}).join(""),u+="</div>",x.overlayBody.innerHTML=u,x.overlayBody.querySelectorAll(".compose-btn").forEach(y=>{y.onclick=()=>{const g=y.dataset.a,c=y.dataset.b,M=y.dataset.result,_=y.dataset.resultName;if(r.composeKeyword(g,c,M)){m(`✦ 合成成功：${_}`);const P=window.COMPOSED_MEMORIES?.[M];P&&!r.isMemoryUnlocked(P.id)&&(r.saveMemory(P.id,P.text,P.title),m(`✦ 合成回忆：${P.title}`),E("memory")),ft()}}})}d(ft,"renderKeywords");function pt(){F&&(F.disconnect(),F=null)}d(pt,"disposeCgGallery");function Mt(){pt();const t=U.filter(k=>r.isCGUnlocked(k.id)).length,f=`<div style="margin-bottom:16px;padding:14px 18px;background:linear-gradient(135deg, rgba(80,40,100,0.22), rgba(40,30,60,0.35));border:1px solid rgba(255,200,220,0.25);border-radius:12px;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
        <span style="font-size:14px;color:#ffd8e4;letter-spacing:3px;">✦ CG 收集</span>
        <span style="font-size:13px;color:#ffb8c8;">${t} / ${U.length}</span>
      </div>
      <div style="height:8px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
        <div style="height:100%;width:${Math.round(t/U.length*100)}%;background:linear-gradient(90deg,#ffb8c8,#c8a8e0);border-radius:4px;"></div>
      </div>
    </div>`;x.overlayBody.innerHTML=f+'<div class="cg-grid" data-cg-grid></div><div data-cg-sentinel style="height:1px"></div><div data-cg-more style="text-align:center;color:rgba(255,255,255,0.55);padding:14px;font-size:12px;">向下滚动加载更多</div>';const o=x.overlayBody.querySelector("[data-cg-grid]"),i=x.overlayBody.querySelector("[data-cg-sentinel]"),p=x.overlayBody.querySelector("[data-cg-more]");let h=0;const l=4;let s=null;function u(){o.querySelectorAll("[data-cg]:not([data-bound])").forEach(k=>{k.dataset.bound="1",k.style.cursor="pointer",k.onclick=()=>{L(),R(k.dataset.cg)}})}d(u,"bindCards");function w(){if(!o.isConnected){s&&(s.disconnect(),F===s&&(F=null));return}const k=U.slice(h,h+l);k.length&&(o.insertAdjacentHTML("beforeend",k.map(T=>{const y=r.isCGUnlocked(T.id);return`<div class="cg-card ${y?"unlocked":"locked"}"${y?` data-cg="${T.id}"`:""}>
          ${y?z(T,"card"):`<div class="cg-locked-placeholder"><div>？？？</div><div style="font-size:11px;color:rgba(255,255,255,0.62);margin-top:8px;">${T.heroine}</div></div>`}
          <div class="cg-info">
            <div class="cg-title">${y?T.title:"未解锁"}</div>
            <div class="cg-heroine">${T.heroine}</div>
          </div>
        </div>`}).join("")),h+=k.length,u(),h>=U.length&&(p.textContent=`已显示全部 ${U.length} 张`,s&&(s.disconnect(),F===s&&(F=null))))}d(w,"appendBatch"),typeof window.requestAnimationFrame=="function"?window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>window.setTimeout(w,0))):window.setTimeout(w,0),h<U.length&&("IntersectionObserver"in window?(s=new IntersectionObserver(k=>{k.some(T=>T.isIntersecting)&&w()},{root:x.overlayBody,rootMargin:"240px 0px"}),F=s,s.observe(i)):x.overlayBody.addEventListener("scroll",()=>{i.getBoundingClientRect().top<x.overlayBody.getBoundingClientRect().bottom+240&&w()},{passive:!0}))}d(Mt,"renderCGGallery");function _t(){const t=[{title:"序章 · 第 1 日",nodes:["prologue_1","prologue_8","prologue_19","prologue_25","prologue_32"]},{title:"共通线 · 第 2-5 日",nodes:["common_day2_morning","day2_choice","d2_senior_easter","d2_noon","common_day3_morning","d3_choice","d3_xiazhi_minigame","d3_noon","common_day4_morning","d4_choice","d4_shiyu_minigame","d4_sunian_minigame","d4_noon","common_day5_morning","d5_route_check"]},{title:"林诗雨线",nodes:["route_shiyu_1","sy_9","sy_minigame","sy_choice_1","sy_ending_good","sy_ending_normal","sy_ending_bad"]},{title:"夏织线",nodes:["route_xiazhi_1","xz_9","xz_minigame","xz_choice_1","xz_ending_good","xz_ending_normal","xz_ending_bad"]},{title:"苏念线",nodes:["route_sunian_1","sn_9","sn_minigame","sn_choice_1","sn_ending_good","sn_ending_normal","sn_ending_bad"]},{title:"学姐线",nodes:["route_senior_1","senior_3","senior_6","senior_10","senior_11","senior_12","senior_14","senior_ending"]},{title:"真结局",nodes:["true_end_entry","true_choice","true_ending"]},{title:"后日谈",nodes:["afterword_entry","afterword_postcard","afterword_reply","afterword_timeline","afterword_autumn","afterword_mailbox_reply","afterword_mailbox_rules","afterword_mailbox_triage","afterword_wall","afterword_wall_reflection","afterword_proofread","afterword_proofread_clean","afterword_proofread_recheck","afterword_ending"]}];x.overlayBody.innerHTML=t.map(f=>`<div class="flow-group">
        <div class="flow-group-title">${f.title}</div>
        <div class="flow-nodes">${f.nodes.map(o=>{const i=Q[o];if(!i)return"";const p=A.visitedNodes[o]>0,h=i.ending,l=i.ending?i.ending.title:i.choice?"选择":(i.text||"").slice(0,16)+"…";return`<div class="flow-node ${p?"visited":""} ${h?"ending":""}" title="${a(i.text||"")}">
            ${p?"":"🔒"}${a(l)}
          </div>`}).join("")}</div>
      </div>`).join("")+`<div style="text-align:center;color:rgba(255,255,255,0.62);padding:20px;font-size:12px;">已访问节点：${Object.keys(A.visitedNodes).length}</div>`}d(_t,"renderFlowchart");function ht(){const t=r.getPersonalityProfile(),f=t.dims,o=r.personalityLabels();let i="";for(const p in f){const h=f[p],l=o[p]?`${o[p][0]}/${o[p][1]}`:p,s=Math.min(50,Math.abs(h)*10),u=h>=0?50:50-s;i+=`<div class="p-bar">
        <span style="width:48px;">${l}</span>
        <div class="p-bar-track"><div class="p-bar-fill" style="left:${u}%;width:${s}%;"></div></div>
        <span style="width:30px;text-align:right;">${h>0?"+":""}${h}</span>
      </div>`}return`<div class="personality-card">
      <div style="font-size:14px;color:#ffd88a;letter-spacing:4px;">✦ 性格画像</div>
      <div class="personality-tags">${t.tags.map(p=>`<span class="p-tag">${p}</span>`).join("")}</div>
      ${i}
    </div>`}d(ht,"renderPersonalityCard");function $t(){const t=r.getInbox().slice().reverse();if(!t.length){x.overlayBody.innerHTML='<div style="text-align:center;color:rgba(255,255,255,0.62);padding:60px 10px;letter-spacing:3px;">收件箱是空的</div>';return}const f='<div class="inbox-list">'+t.map(o=>{const i=CHARACTERS[o.char]||{name:o.from||"未知",color:"#d8d8d8"},p=o.char?i.name?.slice(0,1)||"？":"✉",h=(o.body||"").slice(0,40);let l="";return o.expired&&o.replied===null?l='<span class="inbox-tag expired">超时</span>':o.replied!==null?l='<span class="inbox-tag replied">已回复</span>':o.read||(l='<span class="inbox-tag unread">未读</span>'),`<div class="inbox-msg ${o.read?"":"unread"} ${o.expired&&o.replied===null?"expired":""}" data-id="${a(o.id)}">
        <div class="inbox-avatar" style="background:${i.color};color:#1a1020;">${a(p)}</div>
        <div class="inbox-body">
          <div class="inbox-from">${l}${a(i.name)}</div>
          <div class="inbox-preview">${a(h||o.title||"（无内容）")}</div>
          <div class="inbox-meta">${o.title?a(o.title)+" · ":""}${r.formatTime(o.ts)}</div>
        </div>
      </div>`}).join("")+"</div>";x.overlayBody.innerHTML=f,x.overlayBody.querySelectorAll(".inbox-msg").forEach(o=>{o.onclick=()=>{const i=o.dataset.id,p=r.getInbox().find(h=>h.id===i);p&&(r.markInboxRead(i),xt(),gt(p))}})}d($t,"renderInbox");function gt(t){let f=document.getElementById("inbox-reply-layer");f||(f=document.createElement("div"),f.id="inbox-reply-layer",f.className="inbox-reply-layer",document.getElementById("game").appendChild(f)),f.innerHTML="";const o=CHARACTERS[t.char]||{name:t.from||"未知",color:"#d8d8d8"},i=document.createElement("div");if(i.className="inbox-reply-card",i.innerHTML=`
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:18px;">
        <div class="inbox-avatar" style="background:${o.color};color:#1a1020;width:42px;height:42px;">${a(o.name.slice(0,1))}</div>
        <div>
          <div style="font-size:15px;letter-spacing:3px;color:#ffd8e4;">${a(o.name)}</div>
          ${t.title?`<div style="font-size:12px;color:rgba(255,200,220,0.66);letter-spacing:2px;">${a(t.title)}</div>`:""}
        </div>
      </div>
      <div style="font-size:14px;line-height:2;color:rgba(255,240,248,0.9);letter-spacing:1px;margin-bottom:18px;white-space:pre-wrap;">${a(t.body||"")}</div>
    `,f.appendChild(i),t.replied===null&&!t.expired&&t.deadline){const l=r.markInboxOpened(t.id);l&&Date.now()-l>=t.deadline&&r.markInboxExpired(t.id),t=r.getInbox().find(s=>s.id===t.id)||t}const p=t.expired&&t.replied===null;if(t.replied!==null){const l=document.createElement("div");l.style.cssText="margin-top:8px;padding:12px;background:rgba(120,200,140,0.12);border-left:3px solid rgba(150,220,170,0.5);border-radius:6px;font-size:13px;color:#c8f0d0;line-height:1.8;letter-spacing:1px;",l.innerHTML=`<b style="color:#a8d8b8;">你的回复：</b><br>${a(typeof t.replied=="string"?t.replied:"（已选择）")}`,i.appendChild(l);const s=document.createElement("button");s.textContent="关闭",s.className="choice-btn",s.style.cssText="margin-top:18px;display:block;margin-left:auto;padding:8px 22px;background:rgba(60,40,80,0.6);border:1px solid rgba(255,200,220,0.4);color:#ffd8e4;border-radius:8px;cursor:pointer;letter-spacing:3px;",s.onclick=()=>f.remove(),i.appendChild(s)}else if(p){const l=document.createElement("div");l.style.cssText="margin-top:8px;padding:12px;background:rgba(120,120,140,0.12);border-left:3px solid rgba(150,150,170,0.5);border-radius:6px;font-size:13px;color:#c0c0c0;line-height:1.8;",l.textContent="未在限时内回复。消息已过期。",i.appendChild(l);const s=document.createElement("button");s.textContent="关闭",s.className="choice-btn",s.style.cssText="margin-top:18px;display:block;margin-left:auto;padding:8px 22px;background:rgba(60,40,80,0.6);border:1px solid rgba(255,200,220,0.4);color:#ffd8e4;border-radius:8px;cursor:pointer;letter-spacing:3px;",s.onclick=()=>f.remove(),i.appendChild(s)}else{let u=function(){const g=Math.max(0,Math.floor(l/1e3));s.textContent=`⏳ 倒计时 ${g}s`,s.classList.toggle("warn",g<=10)};d(u,"updateCountdown");let l=Math.max(0,(t.deadline||0)-(Date.now()-(t.openedAt||Date.now())));const s=document.createElement("div");s.className="inbox-countdown",i.appendChild(s),u();const w=setInterval(()=>{l-=1e3,l<=0?(clearInterval(w),r.markInboxExpired(t.id),f.remove(),m("消息超时未回复")):u()},1e3);i._countdownTimer=w;const k=f.remove.bind(f);f.remove=function(){clearInterval(w),k()};const T=document.createElement("div");if(T.style.cssText="margin-top:14px;display:flex;flex-direction:column;gap:10px;",i.appendChild(T),t.type==="free"){const g=document.createElement("textarea");g.placeholder=t.hint||"在此写下你想说的话…",g.style.cssText="width:100%;height:100px;padding:14px;background:rgba(20,15,30,0.85);border:1px solid rgba(255,200,220,0.3);border-radius:10px;color:#ffe8f0;font-family:inherit;font-size:14px;line-height:1.8;resize:none;",g.maxLength=160,T.appendChild(g);const c=document.createElement("button");c.textContent="✉ 寄出",c.className="choice-btn",c.style.cssText="padding:10px 22px;background:linear-gradient(135deg,rgba(180,80,120,0.5),rgba(140,60,160,0.5));border:1px solid rgba(255,200,220,0.5);border-radius:8px;color:#ffd8e4;letter-spacing:3px;cursor:pointer;",c.onclick=()=>{const M=g.value.trim();if(!M){m("不能为空");return}clearInterval(w),r.markInboxReplied(t.id,M);const _=(t.matchings||[]).filter(P=>P.keywords.some(St=>M.includes(St)));if(_.length>0&&_[0].add&&C(_[0].add),_.length>0&&_[0].personality)for(const P in _[0].personality)r.addPersonality(P,_[0].personality[P]);if(_.length>0&&_[0].memory){const P=typeof _[0].memory=="string"?_[0].memory:_[0].memory.id;P&&r.saveMemory(P,M,_[0].memoryTitle)}m(_.length>0?`✦ 回复触发：${_[0].id}`:"已寄出"),f.remove(),$()},T.appendChild(c)}else(t.options||[]).forEach(g=>{const c=document.createElement("button");c.className="choice-btn",c.textContent=g.text,c.style.cssText="padding:10px 18px;background:rgba(60,40,80,0.6);border:1px solid rgba(255,200,220,0.3);border-radius:8px;color:#ffd8e4;letter-spacing:2px;cursor:pointer;text-align:left;",c.onclick=()=>{if(clearInterval(w),r.markInboxReplied(t.id,g.text),g.add&&(C(g.add),$()),g.personality)for(const M in g.personality)r.addPersonality(M,g.personality[M]);m("已回复"),f.remove()},T.appendChild(c)});const y=document.createElement("button");y.textContent="稍后回复（保留倒计时）",y.style.cssText="margin-top:4px;padding:6px 14px;background:transparent;border:none;color:rgba(255,200,220,0.66);font-size:12px;cursor:pointer;letter-spacing:2px;",y.onclick=()=>{clearInterval(w),f.remove()},i.appendChild(y)}}d(gt,"showInboxReply");function yt(){const t=window.MOMENTS||[],f=r.getMoments().slice().reverse();if(!f.length){x.overlayBody.innerHTML='<div style="text-align:center;color:rgba(255,255,255,0.62);padding:60px 10px;letter-spacing:3px;">还没有动态</div>';return}const o=r.getLikedMoments(),i=r.getMomentComments(),p='<div class="moments-list">'+f.map(h=>{const l=t.find(g=>g.id===h.id);if(!l)return"";const s=CHARACTERS[l.char]||{name:"未知",color:"#d8d8d8"},u=o.includes(l.id),w=i[l.id]||[],k=l.comments?`<div class="moment-comment-list" data-id="${l.id}">${w.map(g=>{const c=l.comments.find(M=>M.value===g);return`<div class="moment-comment"><b>我：</b> ${a(c?c.text:g)}</div>`}).join("")}</div>`:"",T=(l.comments||[]).filter(g=>!w.includes(g.value)),y=T.length>0?`<div class="moment-comments" data-id="${l.id}">${T.map(g=>`<span class="moment-action comment-opt" data-id="${l.id}" data-value="${a(g.value)}" style="display:inline-block;margin-right:8px;margin-bottom:4px;font-size:12px;">${a(g.text)}</span>`).join("")}</div>`:"";return`<div class="moment-card" data-id="${l.id}">
        <div class="moment-head">
          <div class="moment-avatar" style="background:${s.color};color:#1a1020;">${a(s.name.slice(0,1))}</div>
          <div class="moment-name" style="color:${s.color};">${a(s.name)}</div>
          <div class="moment-time">${r.formatTime(h.ts).slice(5,16)}</div>
        </div>
        <div class="moment-text">${a(l.text)}</div>
        ${l.image?`<img class="moment-image" src="${l.image}" alt="">`:""}
        <div class="moment-actions">
          <span class="moment-action like-btn ${u?"liked":""}" data-id="${l.id}">${u?"❤️":"🤍"} ${u?"已赞":"点赞"}</span>
          <span class="moment-action" style="color:rgba(255,200,220,0.66);">${(l.likes||0)+(u?1:0)} 人赞</span>
        </div>
        ${k}
        ${y}
      </div>`}).join("")+"</div>";x.overlayBody.innerHTML=p,x.overlayBody.querySelectorAll(".like-btn").forEach(h=>{h.onclick=()=>{const l=h.dataset.id,s=r.toggleLikeMoment(l);if(s===null){m("操作失败：浏览器存储不可用");return}const u=t.find(w=>w.id===l);s&&u&&u.likeAffection&&(C(u.likeAffection),$()),h.classList.toggle("liked",s),h.innerHTML=s?"❤️ 已赞":"🤍 点赞",m(s?"已点赞":"取消点赞")}}),x.overlayBody.querySelectorAll(".comment-opt").forEach(h=>{h.onclick=()=>{const l=h.dataset.id,s=h.dataset.value;if(r.addMomentComment(l,s)){const w=t.find(k=>k.id===l)?.comments?.find(k=>k.value===s);if(w&&w.add&&(C(w.add),$()),w&&w.personality)for(const k in w.personality)r.addPersonality(k,w.personality[k]);m("已评论"),yt()}}})}d(yt,"renderMoments");function Et(t,f){document.querySelectorAll(".clue-tip").forEach(w=>w.remove());const o=document.createElement("div");o.className="clue-tip";const i=t.title?`<div style="color:#ffd88a;font-size:13px;margin-bottom:6px;letter-spacing:2px;">${a(t.title)}</div>`:"";o.innerHTML=i+a(t.text),x.clueLayer.appendChild(o);const p=f.getBoundingClientRect(),h=document.getElementById("game").getBoundingClientRect(),l=o.getBoundingClientRect();let s=p.left-h.left+p.width+8,u=p.top-h.top;s+l.width>h.width-10&&(s=p.left-h.left-l.width-8),u+l.height>h.height-10&&(u=h.height-l.height-10),u<10&&(u=10),o.style.left=s+"px",o.style.top=u+"px",setTimeout(()=>{const w=document.createElement("div");w.textContent="✕ 收起",w.style.cssText="margin-top:10px;text-align:right;color:rgba(255,200,220,0.6);font-size:12px;cursor:pointer;letter-spacing:2px;",w.onclick=k=>{k.stopPropagation(),o.remove()},o.appendChild(w)},100)}return d(Et,"showClueTip"),{renderSaveSlots:ot,renderConfig:kt,renderHistory:it,renderStats:Ct,renderGallery:Lt,renderAbout:dt,renderKeywords:ft,renderCGGallery:Mt,renderFlowchart:_t,renderPersonalityCard:ht,renderInbox:$t,showInboxReply:gt,renderMoments:yt,showClueTip:Et,disposeCgGallery:pt}};
