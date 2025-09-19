// 游戏状态管理
class SushiGame {
    constructor() {
        this.money = 0;
        this.level = 1;
        this.target = 160;
        this.timeLeft = 120; // 2 minutes total

        // plate items queue, shown left->right
        this.plate = [];

        // crafting state for nigiri
        this.hasRice = false;
        this.topping = null; // 'salmon' | 'caviar' | 'seaweed'

        // current customer requirements (counts)
        this.requirements = { salmon: 0, caviar: 0, seaweed: 0, pickle: 0, miso: 0 };

        this.prices = { salmon: 15, caviar: 10, seaweed: 7, pickle: 4, miso: 3 };
        this.names = { salmon: '三文鱼手握', caviar: '鱼子酱手握', seaweed: '海草手握', pickle: '酸萝卜小卷', miso: '味增汤' };

        this.timerId = null;
        this.started = false;
        this.musicPlaying = false;

        this.init();
        this.controlsDisabled = false;
    }

    initializeGame() {}

    init() {
        this.bindEvents();
        this.updateHud();
        // 初始禁用所有操作，等待 Start
        this.disableControls();
        const startBtn = document.getElementById('btn-new');
        if (startBtn) {
            startBtn.disabled = false;
            startBtn.textContent = 'Start';
        }
        document.getElementById('timer').textContent = this.timeLeft;
    }

    bindEvents() {
        // 顶部与操作按钮
        document.getElementById('btn-new').addEventListener('click', () => {
            if (!this.started || this.controlsDisabled) {
                this.startGame();
            }
        });
        document.getElementById('repeat').addEventListener('click', () => this.resetPlate());
        document.getElementById('serve').addEventListener('click', () => this.serve());

        // 食材与制作
        document.getElementById('rice').addEventListener('click', () => this.addRice());
        document.getElementById('salmon').addEventListener('click', () => this.addTopping('salmon'));
        document.getElementById('caviar').addEventListener('click', () => this.addTopping('caviar'));
        document.getElementById('seaweed').addEventListener('click', () => this.addTopping('seaweed'));
        document.getElementById('pinch').addEventListener('click', () => this.pinch());

        // 快速物品
        document.getElementById('pickle').addEventListener('click', () => this.addToPlate('pickle'));
        document.getElementById('miso').addEventListener('click', () => this.addToPlate('miso'));

        // 音乐控制
        document.getElementById('musicToggle').addEventListener('click', () => this.toggleMusic());
    }


    // 新顾客需求： nigiri各0-2，小卷0-2，味增汤0-1
    newCustomer() {
        this.resetPlate();
        const rnd = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
        this.requirements = {
            salmon: rnd(0, 2),
            caviar: rnd(0, 2),
            seaweed: rnd(0, 2),
            pickle: rnd(0, 2),
            miso: rnd(0, 1)
        };
        this.renderRequirements();
    }

    renderRequirements() {
        const list = document.getElementById('needs-list');
        list.innerHTML = '';
        Object.entries(this.requirements).forEach(([key, count]) => {
            if (count === 0) return;
            const div = document.createElement('span');
            div.className = 'need-chip';
            const name = this.names[key];
            div.textContent = `${name} × ${count}`;
            list.appendChild(div);
        });
    }

    // Crafting
    addRice() {
        this.hasRice = true;
        this.notify('加入米饭');
    }

    addTopping(kind) {
        this.topping = kind;
        this.notify(`加入${this.names[kind] }食材`);
    }

    pinch() {
        if (!this.hasRice || !this.topping) {
            this.showNotification('需要米饭和配料后才能捏出手握', 'warning');
            return;
        }
        // 显示 Squeezing 和音效
        this.showSqueezing();
        this.addToPlate(this.topping);
        this.hasRice = false;
        this.topping = null;
    }

    // Plate management
    addToPlate(kind) {
        if (!['salmon','caviar','seaweed','pickle','miso'].includes(kind)) return;
        this.plate.push(kind);
        this.renderPlate();
        this.playSound('add');
    }

    renderPlate() {
        const tray = document.getElementById('tray');
        tray.innerHTML = '';
        this.plate.forEach(item => {
            const div = document.createElement('div');
            div.className = `dish ${item}`;
            div.textContent = this.names[item];
            tray.appendChild(div);
        });
    }

    resetPlate() {
        this.plate = [];
        this.hasRice = false;
        this.topping = null;
        this.renderPlate();
    }

    // 提交盘子
    serve() {
        // 统计盘子
        const counts = { salmon:0, caviar:0, seaweed:0, pickle:0, miso:0 };
        this.plate.forEach(k => counts[k]++);

        // 验证与计价
        const req = this.requirements;
        // 必须完全匹配
        for (const k of Object.keys(counts)) {
            if (counts[k] !== req[k]) {
                this.showNotification('与顾客需求不匹配，请检查数量', 'warning');
                this.playSound('remove');
                return;
            }
        }

        // 计算金额
        let gain = 0;
        Object.keys(counts).forEach(k => {
            gain += counts[k] * (this.prices[k] || 0);
        });
        this.money += gain;
        this.playSound('complete');
        this.showNotification(`完成订单，收入 +${gain}`, 'success');

        // 完成订单后立即生成新订单（无限订单）
        this.newCustomer();
        this.updateHud();
    }

    updateHud() {
        document.getElementById('money').textContent = this.money;
        document.getElementById('level').textContent = '∞'; // 无限订单
        document.getElementById('target').textContent = this.target;
    }

    startTimer() {
        if (this.timerId) clearInterval(this.timerId);
        document.getElementById('timer').textContent = this.timeLeft + 's';
        this.timerId = setInterval(() => {
            this.timeLeft--;
            document.getElementById('timer').textContent = this.timeLeft + 's';
            if (this.timeLeft <= 0) {
                this.endGame(false);
            }
        }, 1000);
    }

    endGame(force) {
        clearInterval(this.timerId);
        this.timerId = null;
        // 时间到提示
        if (!force && this.timeLeft <= 0) {
            this.showNotification('时间到！游戏结束', 'warning');
        }
        const success = this.money >= this.target;
        const msg = success ? `恭喜达成目标！总金额 ${this.money}` : `未达成目标，金额 ${this.money}`;
        this.showNotification(msg, success ? 'success' : 'warning');
        this.disableControls();
        // 允许重新开始
        const startBtn = document.getElementById('btn-new');
        if (startBtn) {
            startBtn.textContent = 'Restart';
            startBtn.disabled = false;
        }
        this.started = false;
    }

    notify(msg) { this.showNotification(msg, 'info'); }

    // 保留音效与通知函数

    // 移除旧的未使用方法

    

    // 更新分数显示
    updateScore() {
        const earningsElement = document.getElementById('total-earnings');
        const customersElement = document.getElementById('customers-served');
        
        earningsElement.textContent = this.totalEarnings;
        customersElement.textContent = this.customersServed;
        
        // 添加更新动画
        earningsElement.parentElement.classList.add('updated');
        customersElement.parentElement.classList.add('updated');
        
        setTimeout(() => {
            earningsElement.parentElement.classList.remove('updated');
            customersElement.parentElement.classList.remove('updated');
        }, 500);
    }

    // 播放音效
    playSound(type) {
        // 创建音频上下文（如果需要的话）
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }

        const ctx = this.audioContext;
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);

        // 根据类型设置不同的音效
        switch (type) {
            case 'add':
                oscillator.frequency.setValueAtTime(800, ctx.currentTime);
                oscillator.frequency.exponentialRampToValueAtTime(1000, ctx.currentTime + 0.1);
                gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
                oscillator.start(ctx.currentTime);
                oscillator.stop(ctx.currentTime + 0.1);
                break;
            case 'remove':
                oscillator.frequency.setValueAtTime(400, ctx.currentTime);
                oscillator.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.1);
                gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
                oscillator.start(ctx.currentTime);
                oscillator.stop(ctx.currentTime + 0.1);
                break;
            case 'complete':
                // 成功音效 - 上升音阶
                const frequencies = [523, 659, 784, 1047]; // C5, E5, G5, C6
                frequencies.forEach((freq, index) => {
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.frequency.setValueAtTime(freq, ctx.currentTime + index * 0.1);
                    gain.gain.setValueAtTime(0.1, ctx.currentTime + index * 0.1);
                    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + index * 0.1 + 0.2);
                    osc.start(ctx.currentTime + index * 0.1);
                    osc.stop(ctx.currentTime + index * 0.1 + 0.2);
                });
                break;
        }
    }

    // 显示通知
    showNotification(message, type = 'info') {
        // 创建通知元素
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        
        // 添加样式
        Object.assign(notification.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            padding: '15px 20px',
            borderRadius: '10px',
            color: 'white',
            fontWeight: 'bold',
            zIndex: '1000',
            transform: 'translateX(100%)',
            transition: 'transform 0.3s ease',
            boxShadow: '0 4px 15px rgba(0, 0, 0, 0.2)',
            maxWidth: '300px',
            wordWrap: 'break-word'
        });

        // 根据类型设置颜色
        const colors = {
            success: 'linear-gradient(45deg, #00b894, #00a085)',
            warning: 'linear-gradient(45deg, #fdcb6e, #e17055)',
            error: 'linear-gradient(45deg, #e17055, #d63031)',
            info: 'linear-gradient(45deg, #74b9ff, #0984e3)'
        };
        notification.style.background = colors[type] || colors.info;

        // 添加到页面
        document.body.appendChild(notification);

        // 显示动画
        setTimeout(() => {
            notification.style.transform = 'translateX(0)';
        }, 100);

        // 自动隐藏
        setTimeout(() => {
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }

    showSqueezing() {
        const label = document.getElementById('squeeze-label');
        if (!label) return;
        label.style.display = 'block';
        this.playSound('add');
        setTimeout(() => {
            label.style.display = 'none';
        }, 400);
    }

    disableControls() {
        this.controlsDisabled = true;
        const ids = ['btn-new','repeat','serve','rice','salmon','caviar','seaweed','pinch','pickle','miso'];
        ids.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.disabled = true;
        });
    }

    enableControls() {
        this.controlsDisabled = false;
        const ids = ['repeat','serve','rice','salmon','caviar','seaweed','pinch','pickle','miso'];
        ids.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.disabled = false;
        });
        // Start 按钮在游戏中保持禁用
        const startBtn = document.getElementById('btn-new');
        if (startBtn) startBtn.disabled = true;
    }

    // 音乐控制
    toggleMusic() {
        const music = document.getElementById('backgroundMusic');
        const musicBtn = document.getElementById('musicToggle');
        
        if (this.musicPlaying) {
            music.pause();
            this.musicPlaying = false;
            musicBtn.textContent = '🔇 音乐';
            musicBtn.style.background = 'linear-gradient(45deg, #e17055, #d63031)';
        } else {
            music.play().catch(e => {
                console.log('音乐播放失败:', e);
                this.showNotification('无法播放背景音乐，请检查浏览器设置', 'warning');
            });
            this.musicPlaying = true;
            musicBtn.textContent = '🎵 音乐';
            musicBtn.style.background = 'linear-gradient(45deg, #a29bfe, #6c5ce7)';
        }
    }

    // 开始游戏时自动播放音乐
    startGame() {
        // 重置状态并开始计时
        this.money = 0;
        this.level = 1;
        this.timeLeft = 120;
        this.started = true;
        this.controlsDisabled = false;
        this.resetPlate();
        this.updateHud();
        document.getElementById('timer').textContent = this.timeLeft + 's';
        this.enableControls();
        const startBtn = document.getElementById('btn-new');
        if (startBtn) {
            startBtn.textContent = 'Start';
            startBtn.disabled = true; // 游戏中禁用 Start
        }
        this.newCustomer();
        this.startTimer();
        this.showNotification('游戏开始！请在两分钟内达到目标金额 160', 'info');
        
        // 自动开始播放背景音乐
        if (!this.musicPlaying) {
            this.toggleMusic();
        }
    }
}

// 初始化游戏
const game = new SushiGame();
