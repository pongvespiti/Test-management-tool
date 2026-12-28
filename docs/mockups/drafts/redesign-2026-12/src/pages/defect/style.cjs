module.exports = `
.back{display:flex;align-items:center;gap:8px;margin-bottom:8px;min-height:32px}
.back a{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:500;color:var(--primary)}
.dhead{display:flex;align-items:flex-start;gap:16px;margin-bottom:14px}
.dhead h1{font-size:22px;line-height:32px}
.dmeta{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;font-size:13px;margin-bottom:3px}
.band{margin-bottom:16px;overflow:hidden}
.path{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));padding:12px 20px 10px;border-bottom:1px solid var(--divider)}
.path li{position:relative;padding-right:8px;font-size:12px;line-height:1.5;color:var(--muted-foreground)}
.path li::before{content:'';display:block;height:4px;border-radius:4px;background:#e3e6ec;margin-bottom:7px}
.path li.past::before{background:#8ecfa0}
.path li.now::before{background:var(--primary)}
.path li.now.bad::before{background:var(--destructive)}
.path li.now{color:var(--foreground);font-weight:600}
.path li.now.end::before{background:#2f9e44}
.path li.past{color:var(--foreground)}
.path small{font-size:12px;font-weight:400;color:var(--muted-foreground);white-space:nowrap}
.next{display:flex;align-items:center;gap:12px;padding:10px 20px}
.next .say{flex:1;min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px}
.work{border-top:1px solid var(--divider);padding:14px 20px 16px;background:var(--accent)}
.work.plain{background:var(--card)}
.grid{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;align-items:start}
.main-col{display:flex;flex-direction:column;gap:16px;min-width:0}
.sec{display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap}
.cmp{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.half{border:1px solid var(--border);border-radius:12px;overflow:hidden;display:flex;flex-direction:column}
.half>h3{display:flex;align-items:center;gap:7px;font-size:13px;font-weight:600;padding:7px 12px}
.half.good>h3{background:#ebfbee;color:#237032}.half.bad>h3{background:#fff5f5;color:#c92a2a}
.half>div{display:flex;gap:14px;padding:12px;flex:1}
.half .pic{flex:none;position:relative}
.half .txt{min-width:0;display:flex;flex-direction:column;gap:6px;flex:1}
.half .txt p{font-size:15px;line-height:1.55}
.half .src{margin-top:auto;font-size:12px;color:var(--muted-foreground)}
.steps{margin-top:4px}
.steps li{display:grid;grid-template-columns:22px minmax(0,1fr) minmax(0,1fr);gap:10px;padding:6px 10px;font-size:13px;border-radius:8px;align-items:start}
.steps li.cap{font-size:12px;color:var(--muted-foreground);padding-bottom:0}.steps li.no{background:#fff5f5}
.steps .n{color:var(--muted-foreground);text-align:right}
.filecard{display:flex;gap:12px;align-items:center;border:1px solid var(--border);border-radius:10px;padding:8px 12px 8px 8px;min-width:0}
.vid{width:44px;height:58px;border-radius:7px;background:#343a46;color:#fff;display:grid;place-items:center;flex:none}
.drop{border:1px dashed var(--input);border-radius:10px;display:flex;align-items:center;justify-content:center;gap:8px;padding:8px 14px;font-size:13px;color:var(--muted-foreground);min-height:44px}
.files{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:stretch}
.two{display:grid;grid-template-columns:1fr 1fr;gap:14px 20px}
.facts{display:grid;grid-template-columns:auto minmax(0,1fr);gap:7px 12px;font-size:13px;align-items:center}
.facts dt{color:var(--muted-foreground);white-space:nowrap}
.facts dd{min-width:0;text-align:right;display:flex;justify-content:flex-end;align-items:center;gap:6px}
.rail h2{font-size:14px;line-height:20px;margin-bottom:10px}
.rail .card{padding:14px 16px}
.tl{display:flex;flex-direction:column;gap:0;margin-top:14px}
.tl>li{display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:10px;padding:7px 0;font-size:13px;align-items:start}
.tl .ev{width:24px;height:24px;border-radius:50%;background:var(--secondary);color:var(--muted-foreground);display:grid;place-items:center}
.tl .bub{background:var(--muted);border-radius:10px;padding:8px 12px;font-size:14px;margin-top:3px}
.tl time{color:var(--muted-foreground);font-size:12px;white-space:nowrap;padding-top:2px}
.slim{position:fixed;top:var(--head);left:var(--side);right:0;background:var(--card);border-bottom:1px solid var(--border);box-shadow:var(--shadow-bar);display:flex;align-items:center;gap:12px;padding:8px 28px;z-index:25}
.fixform{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 260px;gap:12px 16px}
.pick{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 14px;border-radius:10px;border:1px solid var(--input);background:var(--card);font-weight:600;white-space:nowrap}
.pick.ok{background:#237032;border-color:#237032;color:#fff}.pick.ng{background:#c92a2a;border-color:#c92a2a;color:#fff}
.pick.wait{background:#495057;border-color:#495057;color:#fff}.picks{display:flex;gap:8px}
.retest{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:12px 24px}
.retest .do{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:10px 6px 8px 8px}.retest .do h3,.retest .do>p{padding:0 10px}.retest .do h3{font-size:14px;margin-bottom:2px}
.retest .on{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.logform{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:22px}
.lv{display:flex;border:1px solid var(--input);border-radius:10px;overflow:hidden;background:var(--card)}
.lv button{flex:1;height:36px;display:grid;place-items:center;font-size:13px;border-left:1px solid var(--divider)}
.lv button:first-child{border-left:0}.lv .on{background:var(--accent);box-shadow:inset 0 0 0 2px var(--primary);border-radius:9px}
.auto{background:var(--muted);border-radius:10px;padding:8px 12px 10px}
.auto ul{display:grid;gap:4px;margin-top:4px}.auto li{display:grid;grid-template-columns:14px auto minmax(0,1fr);gap:8px;align-items:center;font-size:13px}.auto li>:last-child{text-align:right}
.lay{display:grid;grid-template-columns:minmax(0,1fr) 400px;border-top:1px solid var(--border)}.lay .qg:first-child{border-top:0}
.pane{align-self:start;padding:16px 18px;display:flex;flex-direction:column;gap:12px;position:sticky;top:var(--head)}
.lay>div{border-right:1px solid var(--border)}.panenext{background:var(--accent);border-radius:12px;padding:12px}
.panecmp{display:grid;grid-template-columns:1fr 1fr;gap:12px}.panecmp p{margin:2px 0 8px;min-height:38px}
.qg{font-size:13px;font-weight:600;padding:8px 16px;background:var(--muted);border-top:1px solid var(--border);border-bottom:1px solid var(--divider)}
.q li{display:flex;align-items:center;gap:12px;padding:7px 16px;border-bottom:1px solid var(--divider);min-height:52px}.q li:last-child{border-bottom:0}.q li.on{background:var(--accent)}.q .st{width:128px;flex:none}.q .ho{width:124px;flex:none;font-size:13px}.q .age{width:48px;flex:none;text-align:right}.qg .num{color:var(--muted-foreground);font-weight:500}.qg.urgent,.qg.urgent .num{color:#c92a2a}.qg.urgent{background:#fff5f5}.panenext.wait{background:var(--muted)}
@media(max-width:1300px){.grid{grid-template-columns:minmax(0,1fr) 264px}.half>div{gap:10px;padding:10px}.dhead h1{font-size:20px;line-height:30px}}
@media(max-width:1300px){.lay{grid-template-columns:minmax(0,1fr) 340px}.logform{grid-template-columns:minmax(0,1fr) 300px}}
@media(max-width:1023px){.lay,.logform{grid-template-columns:minmax(0,1fr)}.pane{display:none}.grid{grid-template-columns:minmax(0,1fr)}.slim{left:0}}
.talk{flex:1}
@media(max-width:639px){.banner{flex-wrap:wrap}.banner>span:nth-child(2){flex:1 1 calc(100% - 30px)!important}.banner .btn{height:40px}.retest,.retest .on{grid-template-columns:minmax(0,1fr)}.picks{flex-wrap:wrap}.retest .do{padding:10px 4px}.lv button,.retest .input,.fixform .input{height:40px}.seg{padding:2px}.seg button{height:40px}.btn.icon{min-width:40px}.q li{flex-wrap:wrap}.q .st,.q .ho{width:auto}.q li>.col{flex-basis:calc(100% - 90px)!important}.q li>.dot~.st{margin-left:20px}.logform>.col{display:contents}.logform>.col:first-child>:nth-child(1){order:1}.logform>.col:last-child>:nth-child(1){order:2}.logform>.col:last-child>:nth-child(2){order:3}.logform>*>*{order:4}.logform{gap:14px}.talk{flex:1 1 100%}.picks{flex:1 1 100%}.cmp,.two,.files,.fixform{grid-template-columns:minmax(0,1fr)}.path{display:none}.next{flex-wrap:wrap;padding:12px 14px}.next .say{flex:1 1 200px}.next .line{flex:1 1 100%}.next .btn.primary{flex:1}
.work{padding:12px 14px}.card.p{padding:14px}.steps li{grid-template-columns:18px minmax(0,1fr)}.steps li>:nth-child(3){grid-column:2}.steps li.cap{display:none}.dhead{gap:6px}.dhead h1{font-size:19px;line-height:28px}
.tl>li{grid-template-columns:28px minmax(0,1fr)}.tl time{grid-column:2;padding:0}.pick{flex:1 1 0;padding:0 8px;justify-content:center;height:44px}}
`;
