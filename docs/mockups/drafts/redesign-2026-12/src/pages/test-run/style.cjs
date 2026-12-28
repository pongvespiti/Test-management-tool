// The run page is one frame of the window height: strip, work area (left panel | case), bar. Only the panels scroll.
module.exports = `
body{overflow:hidden}
.main{position:fixed;inset:0;padding:calc(var(--head) + 10px) 20px 12px calc(var(--side) + 20px);max-width:none;display:flex;flex-direction:column;gap:8px}
.hd{display:flex;align-items:center;gap:8px;min-width:0}.hd .crumbs{margin:0}
.ttl{display:flex;align-items:center;gap:8px;min-width:0;margin-top:-6px}.ttl h1{font-size:19px;line-height:28px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.strip{padding:9px 14px;display:flex;flex-direction:column;gap:8px}
.strip .legend{gap:4px 12px;flex-wrap:nowrap}
.sbtn{display:inline-flex;align-items:center;gap:6px;height:28px;border:1px solid var(--input);border-radius:8px;padding:0 9px;font-size:12.5px;white-space:nowrap;background:var(--card);flex:none}
.sbtn.on{background:var(--accent);border-color:#c5d2f6;color:var(--accent-foreground)}
.pinv{font-size:12.5px;white-space:nowrap;color:var(--muted-foreground)}.pinv b{color:var(--foreground)}
.frame{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.work{flex:1;min-height:0;display:grid;grid-template-columns:var(--cols,40% 1fr)}
.left{border-right:1px solid var(--border);display:flex;flex-direction:column;min-height:0;min-width:0}
.left .tabs{padding:0 8px}.left .tabs>*{padding:9px 9px;font-size:13px}
.lf{display:flex;gap:8px;padding:9px 12px 7px}.lq{display:flex;gap:5px;padding:0 12px 8px}.lq .qv{height:28px;padding:0 10px;font-size:12.5px}
.scroll{flex:1;min-height:0;overflow:hidden}
.sec{display:flex;align-items:center;gap:8px;height:32px;padding:0 12px;background:#eceef3;font-weight:600;font-size:13px}
.cr{display:flex;align-items:center;gap:9px;min-height:41px;padding:5px 12px;border-bottom:1px solid var(--divider);position:relative;font-size:13.5px}
.cr .ct{flex:1;min-width:0;line-height:1.45}.cr.on{background:var(--accent)}.cr.on::before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--primary)}.cr.on .ct{font-weight:600}
.case{display:flex;flex-direction:column;min-height:0;min-width:0}
.pos{display:flex;align-items:center;gap:8px;height:46px;padding:0 14px;border-bottom:1px solid var(--border);flex:none}
.cb{flex:1;min-height:0;overflow:hidden;padding:11px 16px 0;display:flex;flex-direction:column;gap:8px}
.cb>*,.two>div>*{flex:none}.cb>.two{flex:1}.cb h2{font-size:17px;line-height:25px}
.info{display:flex;align-items:center;gap:6px 14px;font-size:12.5px;color:var(--muted-foreground);white-space:nowrap;min-width:0;overflow:hidden}.info b{color:var(--foreground);font-weight:500}
.pre1{display:flex;align-items:center;gap:10px;background:var(--muted);border-radius:8px;padding:6px 11px;font-size:13px}
.steps{border:1px solid var(--border);border-radius:12px;overflow:hidden;flex:none}
.sh{display:flex;align-items:center;gap:10px;height:42px;padding:0 8px 0 13px;border-bottom:1px solid var(--border)}
.st{display:flex;gap:11px;padding:8px 10px 8px 13px;border-bottom:1px solid var(--divider);align-items:center}.st:last-child{border-bottom:0}
.st .tx{flex:1;min-width:0}.st .tx p{font-size:12.5px;color:var(--muted-foreground);line-height:1.5}.st .tx p b{color:var(--foreground);font-weight:400}.st .tx>b{font-weight:500;line-height:1.5}
.no{width:26px;height:26px;border-radius:50%;border:1px solid #adb5bd;display:grid;place-items:center;font-size:12.5px;font-weight:600;flex:none}
.st.ok{background:#f3fbf5}.st.ok .no{background:#237032;border-color:#237032;color:#fff}
.st.ng{background:#fff5f5;box-shadow:inset 4px 0 0 #c92a2a;align-items:flex-start}.st.ng .no{background:#c92a2a;border-color:#c92a2a;color:#fff}
.st.cur{background:#f8faff;box-shadow:inset 0 0 0 2px #9db4f2}.st.cur .no{border-color:var(--primary);color:var(--primary)}
.tri{display:inline-flex;border:1px solid var(--input);border-radius:9px;background:var(--card);height:32px;align-items:center;flex:none}.tri>*{display:inline-flex;align-items:center;gap:5px;padding:0 9px;font-size:12.5px;font-weight:600;height:30px}.tri>*+*{border-left:1px solid var(--divider)}
.tri.dim{border-color:var(--border)}.tap{display:none}.narrow{display:none}.tri .hit{background:#c92a2a;color:#fff}
.thumb{display:inline-flex;flex-direction:column;gap:3px;align-items:center;font-size:11.5px;color:var(--muted-foreground);flex:none}
.advice{display:flex;align-items:center;gap:8px;padding:8px 13px;font-size:13px;border-top:1px solid var(--border)}
.bar2{display:flex;align-items:center;gap:8px;height:56px;padding:0 12px;border-top:1px solid var(--border);background:var(--card);box-shadow:0 -6px 16px -12px rgb(16 24 40/.25);flex:none;position:relative;z-index:3;border-radius:0 0 15px 15px}
.bar2 .sv{font-size:12px;color:var(--muted-foreground);line-height:1.35;white-space:nowrap}
.alertbar{display:flex;align-items:center;gap:10px;background:#fff4e6;border-top:1px solid #f3d9ad;padding:7px 14px;font-size:13px;flex:none}
.rf{display:flex;flex-direction:column;gap:9px}.rf .area{min-height:52px;font-size:13px;padding:7px 11px}
.drop{border:1px dashed #adb5bd;border-radius:10px;padding:9px;text-align:center;font-size:12.5px;color:var(--muted-foreground)}
.ids{display:grid;grid-template-columns:auto 1fr 1.25fr;gap:0;font-size:13px;border:1px solid var(--border);border-radius:10px;overflow:hidden}.ids>*{padding:7px 10px;border-bottom:1px solid var(--divider);background:var(--card)}.ids>.h{background:var(--muted);font-size:12px;font-weight:600;color:var(--muted-foreground)}.ids>.bad{background:#fff4e6}
.envg{display:grid;grid-template-columns:1fr 1fr;gap:2px 14px;font-size:12.5px}.envg div{display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px solid var(--divider)}
.upane{padding:11px 14px;display:flex;flex-direction:column;gap:10px}
.tag{display:none}
.svi{display:none}@media (max-width:1300px){.work{--cols:37% 1fr}.sv{display:none}.svi{display:inline-flex}.pos .btn kbd+*{}.pos .btn{padding:0 8px;gap:5px}.hint{display:none}.st{gap:9px}.lq .qv{padding:0 8px}.tri>*{padding:0 7px}.wide{display:none!important}.narrow{display:inline}.bar2 .lefttext{font-size:11px;max-width:96px;white-space:normal;line-height:1.3}.strip .legend{gap:4px 9px}.bar2{gap:6px;padding:0 10px}.bar2 .res{padding:0 8px;gap:5px}.pos{gap:6px;padding:0 12px}}
`;
