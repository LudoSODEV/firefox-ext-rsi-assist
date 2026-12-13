// Storage utility functions for RSI Assist

const Storage =
{
	get(keys, callback)
	{
		chrome.storage.local.get(keys, callback);
	},

	set(data, callback)
	{
		chrome.storage.local.set(data, callback);
	},

	clear(callback)
	{
		chrome.storage.local.clear(callback);
	},

	onChanged(listener)
	{
		chrome.storage.onChanged.addListener(listener);
	},

	loadSnippetLists(callback)
	{
		this.get(['snippetLists', 'activeSnippetList'], function handleStorageResult(result)
		{
			const snippetLists = result.snippetLists || {};
			if (Object.keys(snippetLists).length === 0)
			{
				snippetLists['Défaut'] = [];
			}

			const activeSnippetList = result.activeSnippetList || Object.keys(snippetLists)[0] || '';
			callback(snippetLists, activeSnippetList, result);
		});
	},

	saveSnippetLists(snippetLists, activeSnippetList, callback)
	{
		const data = {
			snippetLists: snippetLists
		};

		if (activeSnippetList !== undefined)
		{
			data.activeSnippetList = activeSnippetList;
		}

		this.set(data, callback);
	}
};
