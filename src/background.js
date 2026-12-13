// Background script for RSI Assist
// Manages action popup routing based on whether the floating list is displayed on the active tab.

function canDisplayFloatingList(url)
{
	if (!url)
	{
		return false;
	}

	return url.startsWith('http://') || url.startsWith('https://');
}

function openPopupAction(tabId)
{
	chrome.action.setPopup({ tabId: tabId, popup: 'popup.html' });
	if (chrome.action.openPopup)
	{
		chrome.action.openPopup().catch(() => {});
	}
}

function showFloatingListMessage(tabId)
{
	chrome.tabs.sendMessage
	(
		tabId,
		{
			action: 'showFloatingList'
		}
	);
}

function handleScriptExecutionResult(tabId)
{
	if (chrome.runtime.lastError)
	{
		openPopupAction(tabId);
		return;
	}

	showFloatingListMessage(tabId);
}

function handleSendMessageError(tabId)
{
	chrome.scripting.executeScript
	(
		{
			target: { tabId: tabId },
			files: ['storage.js', 'content.js']
		},
		function handleExecutedScript()
		{
			handleScriptExecutionResult(tabId);
		}
	);
}

function handleSendMessageResponse(tabId, response)
{
	if (chrome.runtime.lastError || !response)
	{
		handleSendMessageError(tabId);
		return;
	}

	if (response.isOpen)
	{
		openPopupAction(tabId);
		return;
	}

	showFloatingListMessage(tabId);
}

function checkAndToggleFloatingList(tabId)
{
	chrome.tabs.sendMessage
	(
		tabId,
		{
			action: 'checkFloatingList'
		},
		function handleMessageResponse(response)
		{
			handleSendMessageResponse(tabId, response);
		}
	);
}

function handleActionClicked(tab)
{
	if (!tab || !tab.id)
	{
		return;
	}

	if (!canDisplayFloatingList(tab.url))
	{
		openPopupAction(tab.id);
		return;
	}

	chrome.action.setPopup({ tabId: tab.id, popup: '' });
	checkAndToggleFloatingList(tab.id);
}

function handleRuntimeMessage(request, sender, sendResponse)
{
	if (!sender.tab || !sender.tab.id)
	{
		return;
	}

	if (request.action === 'floatingListOpened')
	{
		chrome.action.setPopup({ tabId: sender.tab.id, popup: 'popup.html' });
		return;
	}

	if (request.action === 'floatingListClosed')
	{
		chrome.action.setPopup({ tabId: sender.tab.id, popup: '' });
		return;
	}
}

// Handle toolbar icon click
chrome.action.onClicked.addListener(handleActionClicked);

// Listen for messages from content script regarding floating list state
chrome.runtime.onMessage.addListener(handleRuntimeMessage);

