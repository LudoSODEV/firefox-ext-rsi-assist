// Options script for RSI Assist - Full configuration page

document.addEventListener
(
	'DOMContentLoaded',
	function ()
	{
		const exportBtn = document.getElementById('export-btn');
		const importBtn = document.getElementById('import-btn');
		const importFile = document.getElementById('import-file');
		const statusElement = document.getElementById('status');
		const listsListElement = document.getElementById('lists-list');
		const addListBtn = document.getElementById('add-list-btn');
		const fontSizeSlider = document.getElementById('font-size-slider');
		const fontSizeValue = document.getElementById('font-size-value');
		const fontSizePreview = document.getElementById('font-size-preview');
		const prefStatusElement = document.getElementById('pref-status');

		let snippetLists = {};
		let activeSnippetList = '';

		function showStatus(message)
		{
			statusElement.textContent = message;
			setTimeout
			(
				function ()
				{
					statusElement.textContent = '';
				},
				3000
			);
		}

		function showPrefStatus(message)
		{
			prefStatusElement.textContent = message;
			setTimeout
			(
				function ()
				{
					prefStatusElement.textContent = '';
				},
				3000
			);
		}

		function applyFontSize(size)
		{
			const numericVal = typeof size === 'number' ? size : parseInt(size, 10);
			if (!isNaN(numericVal))
			{
				fontSizeSlider.value = numericVal;
				fontSizeValue.textContent = numericVal + 'px';
				fontSizePreview.style.fontSize = numericVal + 'px';
			}
		}

		function loadPreferences()
		{
			chrome.storage.local.get
			(
				['floatingFontSize'],
				function (result)
				{
					if (result.floatingFontSize !== undefined)
					{
						applyFontSize(result.floatingFontSize);
					}
				}
			);
		}

		function setupFontSizeListener()
		{
			fontSizeSlider.addEventListener
			(
				'input',
				function ()
				{
					const val = parseInt(fontSizeSlider.value, 10);
					applyFontSize(val);
					chrome.storage.local.set
					(
						{ floatingFontSize: val },
						function ()
						{
							showPrefStatus('Taille du texte enregistrée !');
						}
					);
				}
			);
		}

		function deleteList(listId)
		{
			if (confirm('Voulez-vous vraiment supprimer la liste "' + listId + '" ?'))
			{
				delete snippetLists[listId];
				const listIds = Object.keys(snippetLists);
				if (activeSnippetList === listId)
				{
					activeSnippetList = listIds.length > 0 ? listIds[0] : '';
				}

				chrome.storage.local.set
				(
					{
						snippetLists: snippetLists,
						activeSnippetList: activeSnippetList
					},
					function ()
					{
						loadAllData();
						showStatus('Liste supprimée : ' + listId);
					}
				);
			}
		}

		function renameList(oldId)
		{
			const newName = prompt('Entrez le nouveau nom (ID) pour la liste "' + oldId + '" :', oldId);
			if (!newName)
			{
				return;
			}

			const trimmed = newName.trim();
			if (!trimmed || trimmed === oldId)
			{
				return;
			}

			if (snippetLists[trimmed])
			{
				alert('Une liste avec ce nom existe déjà.');
				return;
			}

			snippetLists[trimmed] = snippetLists[oldId];
			delete snippetLists[oldId];

			if (activeSnippetList === oldId)
			{
				activeSnippetList = trimmed;
			}

			chrome.storage.local.set
			(
				{
					snippetLists: snippetLists,
					activeSnippetList: activeSnippetList
				},
				function ()
				{
					loadAllData();
					showStatus('Liste renommée en : ' + trimmed);
				}
			);
		}

		function createListTableRow(listId, snippets)
		{
			const tr = document.createElement('tr');

			const tdId = document.createElement('td');
			tdId.style.fontWeight = '500';
			tdId.textContent = listId;
			if (listId === activeSnippetList)
			{
				tdId.textContent += ' (Active)';
				tdId.style.color = '#0060df';
			}

			const tdSnippets = document.createElement('td');
			tdSnippets.textContent = snippets.join(', ');

			const tdActions = document.createElement('td');
			tdActions.style.display = 'flex';
			tdActions.style.gap = '8px';
			tdActions.style.flexWrap = 'wrap';

			const editBtn = document.createElement('button');
			editBtn.type = 'button';
			editBtn.className = 'btn-primary';
			editBtn.textContent = 'Modifier';
			editBtn.style.padding = '4px 8px';
			editBtn.style.fontSize = '12px';

			const renameBtn = document.createElement('button');
			renameBtn.type = 'button';
			renameBtn.className = 'btn-secondary';
			renameBtn.textContent = 'Renommer';
			renameBtn.style.padding = '4px 8px';
			renameBtn.style.fontSize = '12px';
			renameBtn.addEventListener
			(
				'click',
				function ()
				{
					renameList(listId);
				}
			);

			const deleteBtn = document.createElement('button');
			deleteBtn.type = 'button';
			deleteBtn.className = 'btn-danger';
			deleteBtn.textContent = 'Supprimer';
			deleteBtn.style.padding = '4px 8px';
			deleteBtn.style.fontSize = '12px';
			deleteBtn.addEventListener
			(
				'click',
				function ()
				{
					deleteList(listId);
				}
			);

			tdActions.appendChild(editBtn);
			tdActions.appendChild(renameBtn);
			tdActions.appendChild(deleteBtn);

			tr.appendChild(tdId);
			tr.appendChild(tdSnippets);
			tr.appendChild(tdActions);

			const detailTr = document.createElement('tr');
			detailTr.style.display = 'none';
			const detailTd = document.createElement('td');
			detailTd.colSpan = 3;
			detailTd.style.background = '#f8f9fa';
			detailTd.style.padding = '12px';

			const editorWrapper = document.createElement('div');
			editorWrapper.style.maxWidth = '600px';

			const snippetsListDiv = document.createElement('div');
			snippetsListDiv.style.marginBottom = '8px';

			const addSnippetBtn = document.createElement('button');
			addSnippetBtn.type = 'button';
			addSnippetBtn.className = 'btn-secondary';
			addSnippetBtn.textContent = '+ Ajouter un snippet';
			addSnippetBtn.style.fontSize = '12px';
			addSnippetBtn.style.padding = '4px 8px';

			editorWrapper.appendChild(snippetsListDiv);
			editorWrapper.appendChild(addSnippetBtn);
			detailTd.appendChild(editorWrapper);
			detailTr.appendChild(detailTd);

			let isExpanded = false;
			let draggedItem = null;
			let saveTimeout = null;

			function triggerAutoSave()
			{
				if (saveTimeout)
				{
					clearTimeout(saveTimeout);
				}

				saveTimeout = setTimeout
				(
					function ()
					{
						const inputs = snippetsListDiv.querySelectorAll('input[type="text"]');
						const updatedSnippets = [];
						inputs.forEach
						(
							function (input)
							{
								const trimmed = input.value.trim();
								if (trimmed.length > 0)
								{
									updatedSnippets.push(trimmed);
								}
							}
						);

						snippetLists[listId] = updatedSnippets;
						tdSnippets.textContent = updatedSnippets.join(', ');

						chrome.storage.local.set
						(
							{ snippetLists: snippetLists },
							function ()
							{
								showStatus('Liste "' + listId + '" mise à jour');
							}
						);
					},
					300
				);
			}

			function renderEditorSnippets()
			{
				snippetsListDiv.innerHTML = '';
				const currentSnippets = snippetLists[listId] || [];

				if (currentSnippets.length === 0)
				{
					addEditorSnippetInput('');
				}
				else
				{
					currentSnippets.forEach
					(
						function (snippetVal)
						{
							addEditorSnippetInput(snippetVal);
						}
					);
				}
			}

			function addEditorSnippetInput(value)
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

				const removeBtn = document.createElement('button');
				removeBtn.type = 'button';
				removeBtn.className = 'btn-danger';
				removeBtn.textContent = '✕';
				removeBtn.title = 'Supprimer';
				removeBtn.style.padding = '4px 8px';
				removeBtn.style.fontSize = '12px';

				removeBtn.addEventListener
				(
					'click',
					function ()
					{
						container.remove();
						triggerAutoSave();
					}
				);

				container.addEventListener
				(
					'dragstart',
					function (e)
					{
						if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON')
						{
							e.preventDefault();
							return;
						}
						draggedItem = container;
						container.classList.add('dragging');
						e.dataTransfer.effectAllowed = 'move';
						e.dataTransfer.setData('text/plain', '');
					}
				);

				container.addEventListener
				(
					'dragend',
					function ()
					{
						container.classList.remove('dragging');
						snippetsListDiv.querySelectorAll('.snippet-container').forEach
						(
							function (c)
							{
								c.classList.remove('drag-over');
							}
						);
						draggedItem = null;
						triggerAutoSave();
					}
				);

				container.addEventListener
				(
					'dragover',
					function (e)
					{
						e.preventDefault();
						e.dataTransfer.dropEffect = 'move';
						container.classList.add('drag-over');
						if (draggedItem && draggedItem !== container)
						{
							const rect = container.getBoundingClientRect();
							const midpoint = rect.top + rect.height / 2;
							if (e.clientY < midpoint)
							{
								snippetsListDiv.insertBefore(draggedItem, container);
							}
							else
							{
								snippetsListDiv.insertBefore(draggedItem, container.nextSibling);
							}
						}
					}
				);

				container.addEventListener
				(
					'dragleave',
					function ()
					{
						container.classList.remove('drag-over');
					}
				);

				container.addEventListener
				(
					'drop',
					function (e)
					{
						e.preventDefault();
						container.classList.remove('drag-over');
						triggerAutoSave();
					}
				);

				container.appendChild(handle);
				container.appendChild(input);
				container.appendChild(removeBtn);
				snippetsListDiv.appendChild(container);
			}

			snippetsListDiv.addEventListener
			(
				'input',
				function ()
				{
					triggerAutoSave();
				}
			);

			addSnippetBtn.addEventListener
			(
				'click',
				function ()
				{
					addEditorSnippetInput('');
					triggerAutoSave();
				}
			);

			editBtn.addEventListener
			(
				'click',
				function ()
				{
					isExpanded = !isExpanded;
					if (isExpanded)
					{
						detailTr.style.display = '';
						editBtn.textContent = 'Fermer';
						renderEditorSnippets();
					}
					else
					{
						detailTr.style.display = 'none';
						editBtn.textContent = 'Modifier';
					}
				}
			);

			const fragment = document.createDocumentFragment();
			fragment.appendChild(tr);
			fragment.appendChild(detailTr);
			return fragment;
		}

		function renderListsTable()
		{
			listsListElement.innerHTML = '';
			const listIds = Object.keys(snippetLists);

			if (listIds.length === 0)
			{
				listsListElement.innerHTML = '<p>Aucune liste de snippets configurée pour le moment.</p>';
				return;
			}

			const table = document.createElement('table');
			const thead = document.createElement('thead');
			thead.innerHTML = '<tr><th>ID de la liste</th><th>Snippets</th><th>Actions</th></tr>';
			table.appendChild(thead);

			const tbody = document.createElement('tbody');
			listIds.forEach
			(
				function (listId)
				{
					const snippets = snippetLists[listId] || [];
					const rowFragment = createListTableRow(listId, snippets);
					tbody.appendChild(rowFragment);
				}
			);

			table.appendChild(tbody);
			listsListElement.appendChild(table);
		}

		addListBtn.addEventListener
		(
			'click',
			function ()
			{
				const newName = prompt('Entrez le nom de la nouvelle liste de snippets :');
				if (!newName)
				{
					return;
				}

				const trimmed = newName.trim();
				if (!trimmed)
				{
					return;
				}

				if (snippetLists[trimmed])
				{
					alert('Une liste avec ce nom existe déjà.');
					return;
				}

				snippetLists[trimmed] = [];
				if (!activeSnippetList)
				{
					activeSnippetList = trimmed;
				}

				chrome.storage.local.set
				(
					{
						snippetLists: snippetLists,
						activeSnippetList: activeSnippetList
					},
					function ()
					{
						loadAllData();
						showStatus('Liste créée : ' + trimmed);
					}
				);
			}
		);

		function loadAllData()
		{
			chrome.storage.local.get
			(
				null,
				function (items)
				{
					snippetLists = items.snippetLists || {};

					// Migrate old flat domain keys if snippetLists is empty
					if (Object.keys(snippetLists).length === 0)
					{
						const oldKeys = Object.keys(items).filter(k => k !== 'activeSnippetList' && k !== 'floatingList' && k !== 'floatingPos' && k !== 'floatingFontSize' && !k.startsWith('floatingList_') && !k.startsWith('floatingPos_'));
						oldKeys.forEach
						(
							function (key)
							{
								if (Array.isArray(items[key]))
								{
									snippetLists[key] = items[key];
								}
							}
						);
					}

					activeSnippetList = items.activeSnippetList || Object.keys(snippetLists)[0] || '';
					renderListsTable();
				}
			);
		}

		function setupExportListener()
		{
			exportBtn.addEventListener
			(
				'click',
				function ()
				{
					chrome.storage.local.get
					(
						null,
						function (items)
						{
							const exportData = {
								snippetLists: items.snippetLists || snippetLists,
								activeSnippetList: items.activeSnippetList || activeSnippetList,
								floatingList: !!items.floatingList,
								floatingPos: items.floatingPos || null,
								floatingFontSize: parseInt(items.floatingFontSize, 10) || 13
							};

							const dataStr = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(exportData, null, 2));
							const downloadAnchor = document.createElement('a');
							downloadAnchor.setAttribute('href', dataStr);
							downloadAnchor.setAttribute('download', 'rsi-assist-backup-' + new Date().toISOString().slice(0, 10) + '.json');
							document.body.appendChild(downloadAnchor);
							downloadAnchor.click();
							downloadAnchor.remove();
							showStatus('Export de toutes les données réussi !');
						}
					);
				}
			);
		}

		function setupImportListener()
		{
			importBtn.addEventListener
			(
				'click',
				function ()
				{
					importFile.click();
				}
			);

			importFile.addEventListener
			(
				'change',
				function (e)
				{
					const file = e.target.files[0];
					if (!file)
					{
						return;
					}

					const reader = new FileReader();
					reader.onload = function (event)
					{
						try
						{
							const parsed = JSON.parse(event.target.result);
							if (!parsed || typeof parsed !== 'object')
							{
								throw new Error('Format JSON invalide');
							}

							const newStorageData = {};
							if (parsed.snippetLists && typeof parsed.snippetLists === 'object')
							{
								newStorageData.snippetLists = parsed.snippetLists;
							}
							else if (parsed.local && typeof parsed.local === 'object')
							{
								// Support migration from old backup format
								const lists = {};
								Object.keys(parsed.local).forEach
								(
									function (key)
									{
										if (parsed.local[key].snippets && Array.isArray(parsed.local[key].snippets))
										{
											lists[key] = parsed.local[key].snippets;
										}
									}
								);
								newStorageData.snippetLists = lists;
							}

							if (parsed.activeSnippetList)
							{
								newStorageData.activeSnippetList = parsed.activeSnippetList;
							}
							if (typeof parsed.floatingList === 'boolean')
							{
								newStorageData.floatingList = parsed.floatingList;
							}
							if (parsed.floatingPos)
							{
								newStorageData.floatingPos = parsed.floatingPos;
							}
							if (parsed.global && parsed.global.floatingFontSize)
							{
								newStorageData.floatingFontSize = parseInt(parsed.global.floatingFontSize, 10);
							}
							else if (parsed.floatingFontSize)
							{
								newStorageData.floatingFontSize = parseInt(parsed.floatingFontSize, 10);
							}

							chrome.storage.local.clear
							(
								function ()
								{
									chrome.storage.local.set
									(
										newStorageData,
										function ()
										{
											loadAllData();
											loadPreferences();
											showStatus('Importation réussie !');
											importFile.value = '';
										}
									);
								}
							);
						}
						catch (error)
						{
							console.error('Error importing JSON:', error);
							showStatus('Erreur lors de l\'importation (fichier JSON invalide)');
							importFile.value = '';
						}
					};
					reader.readAsText(file);
				}
			);
		}

		loadPreferences();
		setupFontSizeListener();
		setupExportListener();
		setupImportListener();
		loadAllData();
	}
);
