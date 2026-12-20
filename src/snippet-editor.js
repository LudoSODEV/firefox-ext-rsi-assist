// Shared snippet editor utility for RSI Assist

const SnippetEditor =
{
	draggedItem: null,

	createSnippetContainer(value, onDelete, onUpdate)
	{
		const container = document.createElement('div');
		container.className = 'snippet-container';
		container.draggable = true;

		const handle = document.createElement('span');
		handle.className = 'snippet-handle';
		handle.textContent = '☰';
		handle.title = 'Glisser pour réordonner';

		const input = document.createElement('input');
		input.type = 'text';
		input.value = value;
		input.placeholder = 'Entrez votre texte...';

		const deleteBtn = document.createElement('button');
		deleteBtn.type = 'button';
		deleteBtn.className = 'btn-danger';
		deleteBtn.textContent = '✕';
		deleteBtn.title = 'Supprimer';

		deleteBtn.addEventListener
		(
			'click',
			function handleDeleteSnippetClick()
			{
				container.remove();
				if (onDelete)
				{
					onDelete();
				}
			}
		);

		container.addEventListener
		(
			'dragstart',
			function handleDragStart(e)
			{
				if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON')
				{
					e.preventDefault();
					return;
				}
				SnippetEditor.draggedItem = container;
				container.classList.add('dragging');
				e.dataTransfer.effectAllowed = 'move';
				e.dataTransfer.setData('text/plain', 'text');
			}
		);

		container.addEventListener
		(
			'dragend',
			function handleDragEnd()
			{
				container.classList.remove('dragging');
				const parent = container.parentElement;
				if (parent)
				{
					parent.querySelectorAll('.snippet-container').forEach
					(
						function removeDragOver(c)
						{
							c.classList.remove('drag-over');
						}
					);
				}
				SnippetEditor.draggedItem = null;
				if (onUpdate)
				{
					onUpdate();
				}
			}
		);

		container.addEventListener
		(
			'dragover',
			function handleDragOver(e)
			{
				e.preventDefault();
				e.dataTransfer.dropEffect = 'move';
				container.classList.add('drag-over');
				const parent = container.parentElement;
				if (!parent || !SnippetEditor.draggedItem || SnippetEditor.draggedItem === container || SnippetEditor.draggedItem.parentElement !== parent)
				{
					return;
				}

				const rect = container.getBoundingClientRect();
				const midpoint = rect.top + rect.height / 2;
				if (e.clientY < midpoint)
				{
					parent.insertBefore(SnippetEditor.draggedItem, container);
				}
				else
				{
					parent.insertBefore(SnippetEditor.draggedItem, container.nextSibling);
				}
			}
		);

		container.addEventListener
		(
			'dragleave',
			function handleDragLeave()
			{
				container.classList.remove('drag-over');
			}
		);

		container.addEventListener
		(
			'drop',
			function handleDrop(e)
			{
				e.preventDefault();
				container.classList.remove('drag-over');
				if (onUpdate)
				{
					onUpdate();
				}
			}
		);

		container.appendChild(handle);
		container.appendChild(input);
		container.appendChild(deleteBtn);
		return container;
	},

	renderSnippets(containerElement, snippets, onDelete, onUpdate)
	{
		containerElement.innerHTML = '';
		if (!snippets || snippets.length === 0)
		{
			const container = this.createSnippetContainer('', onDelete, onUpdate);
			containerElement.appendChild(container);
			return;
		}

		snippets.forEach
		(
			function appendSnippet(snippet)
			{
				const container = SnippetEditor.createSnippetContainer(snippet, onDelete, onUpdate);
				containerElement.appendChild(container);
			}
		);
	},

	extractSnippets(containerElement)
	{
		const inputs = containerElement.querySelectorAll('input[type="text"]');
		const snippets = [];
		inputs.forEach
		(
			function processSnippetInput(input)
			{
				const trimmed = input.value.trim();
				if (trimmed.length > 0)
				{
					snippets.push(trimmed);
				}
			}
		);
		return snippets;
	}
};
