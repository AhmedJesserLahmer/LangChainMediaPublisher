document.addEventListener('DOMContentLoaded', () => {
  const threadList = document.getElementById('thread-list');
  const contentArea = document.getElementById('content-area');
  const refreshBtn = document.getElementById('refresh-btn');
  const activeThreadTitle = document.getElementById('active-thread-title');

  let threads = [];
  let activeThreadId = null;

  async function fetchThreads() {
    try {
      threadList.innerHTML = '<div class="loading-state">Loading threads...</div>';
      const response = await fetch('/api/threads');
      const data = await response.json();
      
      threads = data || [];
      renderThreadList();
    } catch (error) {
      threadList.innerHTML = `<div class="empty-state">Error loading threads: ${error.message}</div>`;
    }
  }

  function renderThreadList() {
    if (threads.length === 0) {
      threadList.innerHTML = '<div class="empty-state">No interrupted threads found.</div>';
      return;
    }

    threadList.innerHTML = '';
    threads.forEach(thread => {
      const item = document.createElement('div');
      item.className = `thread-item ${activeThreadId === thread.thread_id ? 'active' : ''}`;
      item.onclick = () => selectThread(thread.thread_id);
      
      const title = document.createElement('h3');
      title.textContent = `Thread: ${thread.thread_id.substring(0, 8)}...`;
      
      const meta = document.createElement('p');
      meta.textContent = new Date(thread.created_at).toLocaleString();
      
      item.appendChild(title);
      item.appendChild(meta);
      threadList.appendChild(item);
    });
  }

  async function selectThread(threadId) {
    activeThreadId = threadId;
    renderThreadList();
    activeThreadTitle.textContent = `Thread: ${threadId.substring(0, 8)}...`;
    
    try {
      contentArea.innerHTML = '<div class="loading-state">Loading thread state...</div>';
      const response = await fetch(`/api/threads/${threadId}/state`);
      const state = await response.json();
      renderThreadState(threadId, state);
    } catch (error) {
      contentArea.innerHTML = `<div class="empty-state">Error loading thread state: ${error.message}</div>`;
    }
  }

  function renderThreadState(threadId, state) {
    if (!state.tasks || state.tasks.length === 0 || !state.tasks[0].interrupts || state.tasks[0].interrupts.length === 0) {
      contentArea.innerHTML = '<div class="empty-state">No active interrupts found for this thread.</div>';
      return;
    }

    const interruptArray = state.tasks[0].interrupts[0].value;
    const interrupt = Array.isArray(interruptArray) ? interruptArray[0] : interruptArray;
    
    if (!interrupt || !interrupt.action_request) {
      contentArea.innerHTML = '<div class="empty-state">Invalid interrupt format.</div>';
      return;
    }

    const action = interrupt.action_request.action;
    const args = interrupt.action_request.args || {};
    const config = interrupt.config || {};
    const description = interrupt.description || '';

    let html = `<div class="card">
      <span class="badge">Action Required</span>
      <h3>${action}</h3>
      <div class="description" style="margin-bottom: 1.5rem; font-size: 0.9rem; white-space: pre-wrap; color: var(--text-secondary);">${description}</div>
    `;

    // Try to render the post input fields based on args
    html += `<div class="post-content">`;
    if (args.post) {
      html += `
        <label style="display:block;margin-bottom:0.5rem;font-weight:500;">Post Content:</label>
        <textarea id="input-post">${args.post}</textarea>
      `;
    }
    if (args.main_post) {
      html += `
        <label style="display:block;margin-bottom:0.5rem;font-weight:500;">Main Post:</label>
        <textarea id="input-main-post">${args.main_post}</textarea>
      `;
    }
    if (args.reply_post) {
      html += `
        <label style="display:block;margin-bottom:0.5rem;font-weight:500;">Reply Post:</label>
        <textarea id="input-reply-post">${args.reply_post}</textarea>
      `;
    }
    if (args.date) {
      html += `
        <label style="display:block;margin-bottom:0.5rem;font-weight:500;">Schedule Date (or Priority Level):</label>
        <input type="text" id="input-date" value="${args.date}" style="width:100%;background:rgba(0,0,0,0.2);border:1px solid var(--border-color);border-radius:0.5rem;padding:0.75rem;color:#fff;margin-bottom:1rem;">
      `;
    }
    if (args.image !== undefined) {
      html += `
        <label style="display:block;margin-bottom:0.5rem;font-weight:500;">Image URL (type 'remove' to delete):</label>
        <input type="text" id="input-image" value="${args.image}" style="width:100%;background:rgba(0,0,0,0.2);border:1px solid var(--border-color);border-radius:0.5rem;padding:0.75rem;color:#fff;margin-bottom:1rem;">
      `;
    }
    
    // Add text input for a free-form "response" if allow_respond is true
    if (config.allow_respond) {
       html += `
        <label style="display:block;margin-top:1.5rem;margin-bottom:0.5rem;font-weight:500;color:var(--accent-color);">Send Response (Rewrite/Update):</label>
        <textarea id="input-response" placeholder="E.g., rewrite this to be funnier, or change the date to tomorrow" style="min-height:80px;"></textarea>
      `;
    }
    html += `</div>`;

    html += `<div class="action-buttons">`;
    if (config.allow_accept) {
      html += `<button class="btn btn-success" id="btn-accept">Accept</button>`;
    }
    if (config.allow_edit) {
      html += `<button class="btn btn-primary" id="btn-edit">Edit & Save</button>`;
    }
    if (config.allow_respond) {
      html += `<button class="btn btn-primary" id="btn-respond" style="background-color: var(--accent-color);">Send Response</button>`;
    }
    if (config.allow_ignore) {
      html += `<button class="btn btn-danger" id="btn-ignore">Ignore</button>`;
    }
    html += `</div></div>`;

    contentArea.innerHTML = html;

    // Attach event listeners
    const getArgs = () => {
      const result = {};
      const elPost = document.getElementById('input-post');
      const elMainPost = document.getElementById('input-main-post');
      const elReplyPost = document.getElementById('input-reply-post');
      const elDate = document.getElementById('input-date');
      const elImage = document.getElementById('input-image');
      
      if (elPost) result.post = elPost.value;
      if (elMainPost) result.main_post = elMainPost.value;
      if (elReplyPost) result.reply_post = elReplyPost.value;
      if (elDate) result.date = elDate.value;
      if (elImage) result.image = elImage.value;
      
      return result;
    };

    const submitResponse = async (type, payloadArgs) => {
      // The backend expects an array of HumanResponse
      const payload = [{
        type: type,
        args: payloadArgs
      }];

      try {
        contentArea.innerHTML = '<div class="loading-state">Submitting response...</div>';
        const response = await fetch(`/api/threads/${threadId}/resume`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        
        if (!response.ok) {
          throw new Error('Failed to resume thread');
        }
        
        activeThreadId = null;
        activeThreadTitle.textContent = 'Select a thread';
        await fetchThreads();
        contentArea.innerHTML = '<div class="empty-state">Response submitted successfully.</div>';
      } catch (err) {
        contentArea.innerHTML = `<div class="empty-state">Error: ${err.message}</div>`;
      }
    };

    const btnAccept = document.getElementById('btn-accept');
    if (btnAccept) {
      btnAccept.onclick = () => submitResponse("accept", { args: getArgs() });
    }

    const btnEdit = document.getElementById('btn-edit');
    if (btnEdit) {
      btnEdit.onclick = () => submitResponse("edit", { args: getArgs() });
    }

    const btnIgnore = document.getElementById('btn-ignore');
    if (btnIgnore) {
      btnIgnore.onclick = () => submitResponse("ignore", {});
    }

    const btnRespond = document.getElementById('btn-respond');
    if (btnRespond) {
      btnRespond.onclick = () => {
        const responseText = document.getElementById('input-response')?.value;
        if (!responseText) {
          alert('Please enter a response text');
          return;
        }
        submitResponse("response", responseText); // For "response", args is just a string
      };
    }
  }

  refreshBtn.addEventListener('click', fetchThreads);

  // Initial fetch
  fetchThreads();
});
